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
console.log('Live comparison: exact, Cloudflare robots additions, and missing or changed lines passed.');
