import assert from 'node:assert/strict';
import {compareLive} from '../scripts/live-compare.mjs';

const b=text=>Buffer.from(text);
const built='User-agent: *\nAllow: /\n\nSitemap: https://konaito.com/sitemap.xml\n';
const managed='# BEGIN Cloudflare Managed content\nUser-agent: *\nContent-Signal: search=yes,ai-train=no\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n# END Cloudflare Managed Content\n\n';
assert.equal(compareLive('robots.txt',b(built),b(built)),'exact');
assert.equal(compareLive('robots.txt',b(built),b(managed+built)),'contains-build');
assert.equal(compareLive('robots.txt',b(built),b(managed)),null,'The managed block alone is not the built file');
assert.equal(compareLive('robots.txt',b(built),b(managed+built.replace(/Sitemap:.*\n/,''))),null,'A dropped Sitemap line fails');
assert.equal(compareLive('robots.txt',b(built),b(managed+built.replace('Allow: /\n\nS','Disallow: /\n\nS'))),null,'A changed rule fails');
assert.equal(compareLive('robots.txt',b(built),b('')),null);
assert.equal(compareLive('robots.txt',b(''),b(managed)),null,'An empty build never passes');
assert.equal(compareLive('feed.xml',b('<a/>'),b('x<a/>')),null,'Only robots.txt may carry additions');
assert.equal(compareLive('index.html',b('<p>a</p>'),b('<p>b</p>')),null);
const agent=[
  '<meta name="agent:instructions" content="Use this search API. Results are returned in Markdown.">',
  '<meta name="agent:endpoint" content="https://konaito.com/.well-known/search?q={query}">',
  '<meta name="agent:method" content="GET">',
  '<meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/">'
];
const head='<head>\n  <meta name="theme-color" content="#ffffff">\n  ';
const page=head+'<link rel="canonical" href="https://konaito.com/">\n</head><body><p>本文</p></body>\n';
const injected=extra=>page.replace('<link',extra+'<link');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')))),'without-agent-meta');
assert.equal(compareLive('articles/love/index.html',b(page),b(injected(agent.join('')))),'without-agent-meta');
const mail=Buffer.from([1,...Buffer.from('a@example.com').map(byte=>byte^1)]).toString('hex');
const hidden=`<a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="${mail}">[email&#160;protected]</a><script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"></script>`;
assert.equal(compareLive('index.html',b(page.replace('本文','a@example.com')),b(injected(agent.join('')).replace('本文',hidden))),'without-agent-meta');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')+'<meta name="agent:unknown" content="x">'))),null,'A fifth agent meta fails');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')+agent[2]))),null,'A repeated known meta fails');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')).replace('本文','別文'))),null,'A changed body fails beside the known meta');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')+'<script src="x.js"></script>'))),null,'An added script fails beside the known meta');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('').replace('content="GET"','content="GET" http-equiv="refresh"')))),null,'An extra attribute fails');
assert.equal(compareLive('index.html',b(page),b(injected(agent.join('')+'\n  '))),null,'Added whitespace fails');
assert.equal(compareLive('feed.xml',b(page),b(injected(agent.join('')))),null,'Only HTML may carry the agent meta');
const titled='<head>\n  <title>t</title>\n  <script>a()</script>\n  <style>p{}</style>\n  <link rel="canonical" href="https://konaito.com/">\n</head><body><p>本文</p></body>\n';
const placed=(marker,extra)=>b(titled.replace(marker,marker+extra));
const breakout=close=>`<meta name="agent:method" content="</${close}><script>x()</script><${close}>">`;
const four=agent.join('');
assert.equal(compareLive('index.html',b(titled),b(titled.replace('<link',four+'<link'))),'without-agent-meta');
for(const [marker,close] of [['<title>','title'],['<script>','script']]){
  assert.equal(compareLive('index.html',b(titled),placed(marker,breakout(close))),null,`Markup in the content fails inside <${close}>`);
  const all=agent.map((tag,i)=>i===2?breakout(close):tag).join('');
  assert.equal(compareLive('index.html',b(titled),b(titled.replace('<link',all+'<link'))),null,`Markup in the content fails at the known place (</${close}>)`);
}
for(const marker of ['<title>','<script>','<style>','</head>','<p>']){
  assert.equal(compareLive('index.html',b(titled),placed(marker,agent[2])),null,`A known meta after ${marker} fails`);
  assert.equal(compareLive('index.html',b(titled),placed(marker,four)),null,`The four known meta after ${marker} fail`);
}
assert.equal(compareLive('index.html',b(titled),b(titled.replace('<link',[...agent].reverse().join('')+'<link'))),null,'A changed order fails');
assert.equal(compareLive('index.html',b(titled),b(titled.replace('<link',agent.slice(1).join('')+'<link'))),null,'A missing known meta fails');
assert.equal(compareLive('index.html',b(titled),b(titled.replace('<script>',agent[0]+'<script>').replace('<link',agent.slice(1).join('')+'<link'))),null,'A split run fails');
const unplaced='<head></head>';
assert.equal(compareLive('index.html',b(unplaced),b(unplaced.replace('</head>',four+'</head>'))),null,'A page without a canonical link accepts no addition');
console.log('Live comparison: exact, Cloudflare robots and agent meta additions, and missing or changed content passed.');
