import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {titleMarkup} from '../title-wrap.mjs';

const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const style=fs.readFileSync(new URL('../assets/style.css',import.meta.url),'utf8');

// Only a real layout engine can tell whether a title overflows, so this needs a local Chrome.
function findChrome(){
  const cache=path.join(os.homedir(),process.platform==='darwin'?'Library/Caches/ms-playwright':'.cache/ms-playwright');
  const shells=fs.existsSync(cache)?fs.readdirSync(cache).filter(name=>name.startsWith('chromium_headless_shell-')).flatMap(name=>
    fs.readdirSync(path.join(cache,name)).map(build=>path.join(cache,name,build,'chrome-headless-shell'))):[];
  return [process.env.CHROME_PATH,...shells,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium']
    .find(file=>file&&fs.existsSync(file));
}
const chrome=findChrome();

const long=[
  'SuperCalifragilisticExpialidociousWorkflow',
  'アプリケーションプログラミングインターフェースオーケストレーション',
  '大規模言語モデル評価基盤構築運用自動化支援環境整備計画',
  'https://example.com/very/long/path/to/resource',
  'INTERNATIONALIZATION',
  'WWWWWWWWWWWWWWWWWW'
];
const whole=['オンチェーン化されたら？','デジタルネイチャー時代の','「指数関数的進化」は、','Deep Research時代、'];

const contexts=title=>{
  const spans=titleMarkup(title,escape);
  return `<section class="latest"><div class="latest-list"><article class="article-entry entry-lead"><div class="entry-content"><h3 class="entry-title balanced-title"><a href="#">${spans}</a></h3></div></article></div></section>
<article class="reading-page"><header class="article-header"><h1 class="balanced-title">${spans}</h1></header><div class="reading-end"><section class="related-section"><ul class="related-reading"><li><span></span><div><a class="balanced-title" href="#">${spans}</a></div></li></ul></section></div></article>`;
};

function measure(cases){
  const frames=cases.map(({width,title})=>({width,html:`<!doctype html><meta charset="utf-8"><style>${style}</style><body data-page="article"><main class="shell" id="main-content">${contexts(title)}</main>`}));
  const script=`const frames=${JSON.stringify(frames).replaceAll('<','\\u003c')};
const results=frames.map(({width,html})=>{
  const frame=document.body.appendChild(document.createElement('iframe'));
  frame.style.cssText='border:0;height:900px;width:'+width+'px';
  const doc=frame.contentDocument;doc.open();doc.write(html);doc.close();
  return {scroll:doc.documentElement.scrollWidth,client:doc.documentElement.clientWidth,titles:[...doc.querySelectorAll('.balanced-title')].map(element=>{
    const link=element.querySelector('a')||element;
    const tops=new Set([...link.querySelectorAll('.title-unit')].flatMap(unit=>{const range=doc.createRange();range.selectNodeContents(unit);return [...range.getClientRects()].map(rect=>Math.round(rect.top));}));
    const column=element.closest('h1,h3,div').getBoundingClientRect().right;
    const spills=[...link.querySelectorAll('.title-unit')].some(unit=>[...unit.getClientRects()].some(rect=>rect.right>column+.5));
    return {text:link.textContent,lines:tops.size,spills};
  })};
});
document.querySelector('pre').textContent=encodeURIComponent(JSON.stringify(results));`;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'title-wrap-'));
  try{
    const page=path.join(dir,'page.html');
    fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><body><pre></pre><script>${script}</script>`);
    const dom=execFileSync(chrome,['--headless','--disable-gpu','--no-sandbox',`--user-data-dir=${path.join(dir,'profile')}`,'--dump-dom',`file://${page}`],{encoding:'utf8',timeout:300000,stdio:['ignore','pipe','ignore'],maxBuffer:1<<24});
    return JSON.parse(decodeURIComponent(dom.match(/<pre>([^<]+)<\/pre>/)[1]));
  }finally{
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

test('only a unit that every column can hold is kept on one line',()=>{
  const kept=text=>titleMarkup([text],escape).includes('title-keep');
  for(const text of whole)assert.ok(kept(text),text);
  for(const text of long)assert.ok(!kept(text),text);
});

test('a unit longer than its column wraps inside it; a shorter one stays whole',{skip:chrome?false:'no local Chrome (set CHROME_PATH)'},()=>{
  const cases=[256,299,300,312,320,390].flatMap(width=>[...long,...whole].map(text=>({width,title:[text]})));
  const results=measure(cases);
  const overflowing=results.map((result,i)=>({...cases[i],scroll:result.scroll,client:result.client})).filter(result=>result.scroll>result.client);
  assert.deepEqual(overflowing,[]);
  assert.deepEqual(results.flatMap((result,i)=>result.titles.some(title=>title.spills)?[`${cases[i].width} ${cases[i].title}`]:[]),[]);
  results.forEach((result,i)=>{
    assert.equal(result.titles.length,3);
    for(const title of result.titles)assert.equal(title.text,cases[i].title.join(''));
  });
  results.forEach((result,i)=>{
    if(whole.includes(cases[i].title[0]))assert.deepEqual(result.titles.map(title=>title.lines),[1,1,1],`${cases[i].width} ${cases[i].title}`);
  });
});
