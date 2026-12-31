import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {prepareArticles} from '../article-model.mjs';
import {groupByMonth} from '../month-model.mjs';
import {titleMarkup} from '../title-wrap.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));

// Only a real layout engine can tell what is shown and how large, so this needs a local Chrome.
function findChrome(){
  const cache=path.join(os.homedir(),process.platform==='darwin'?'Library/Caches/ms-playwright':'.cache/ms-playwright');
  const shells=fs.existsSync(cache)?fs.readdirSync(cache).filter(name=>name.startsWith('chromium_headless_shell-')).flatMap(name=>
    fs.readdirSync(path.join(cache,name)).map(build=>path.join(cache,name,build,'chrome-headless-shell'))):[];
  return [process.env.CHROME_PATH,...shells,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium']
    .find(file=>file&&fs.existsSync(file));
}
const chrome=findChrome();

// Builds a copy of the site in which the newest lead, the work after it and an older month's lead have no picture.
function buildWithoutPictures(dir){
  const site=path.join(dir,'site');
  fs.cpSync(root,site,{recursive:true,filter:source=>!['.git','dist','node_modules'].includes(path.basename(source))});
  const read=name=>JSON.parse(fs.readFileSync(path.join(site,name),'utf8'));
  const [latest,older]=groupByMonth(prepareArticles(read('articles.json')));
  const ids={lead:latest.articles[0].id,second:latest.articles[1]?.id,olderLead:older.articles[0].id};
  const excluded=read('header-image-excludes.json');
  for(const id of Object.values(ids))if(id)excluded[id]='test fixture';
  fs.writeFileSync(path.join(site,'header-image-excludes.json'),JSON.stringify(excluded));
  const manifest=read('header-images.json');
  for(const id of Object.values(ids))delete manifest[id];
  fs.writeFileSync(path.join(site,'header-images.json'),JSON.stringify(manifest));
  return {ids,html:buildPage(site)};
}

// Builds a copy of the site in which the newest lead has a picture from the given platform.
function buildWithPicture(dir,platform){
  const site=path.join(dir,'site');
  fs.cpSync(root,site,{recursive:true,filter:source=>!['.git','dist','node_modules'].includes(path.basename(source))});
  const read=name=>JSON.parse(fs.readFileSync(path.join(site,name),'utf8'));
  const [latest,older]=groupByMonth(prepareArticles(read('articles.json')));
  const ids={lead:latest.articles[0].id,second:latest.articles[1]?.id,olderLead:older.articles[0].id};
  const manifest=read('header-images.json');
  manifest[ids.lead].platform=platform;
  fs.writeFileSync(path.join(site,'header-images.json'),JSON.stringify(manifest));
  return {ids,html:buildPage(site)};
}

function buildPage(site){
  execFileSync(process.execPath,['build.mjs'],{cwd:site,stdio:'ignore'});
  const html=fs.readFileSync(path.join(site,'dist/index.html'),'utf8');
  const style=fs.readFileSync(path.join(site,'dist/style.css'),'utf8');
  return html.replace(/<script\b[\s\S]*?<\/script>/g,'').replace(/<link rel="stylesheet"[^>]*>/,()=>`<style>${style}</style>`);
}

function probe({ids,titles},doc){
  const view=doc.defaultView;
  const entry=id=>doc.getElementById(id);
  const shown=element=>element.getClientRects().length>0;
  const size=element=>parseFloat(view.getComputedStyle(element).fontSize);
  const lead=entry(ids.lead);
  const title=lead.querySelector('.entry-title');
  const state=()=>({
    tile:shown(lead.querySelector('.entry-thumb')),
    display:view.getComputedStyle(lead).display,
    titleSize:size(title),
    summarySize:size(lead.querySelector('.entry-summary'))
  });
  const overflow=()=>{
    const right=title.getBoundingClientRect().right;
    return doc.documentElement.scrollWidth>doc.documentElement.clientWidth||
      [...title.querySelectorAll('.title-unit')].some(unit=>[...unit.getClientRects()].some(rect=>rect.right>right+.5));
  };
  const result={
    alone:state(),
    others:[ids.second,ids.olderLead].filter(Boolean).map(id=>shown(entry(id).querySelector('.entry-thumb'))),
    headerBottom:doc.querySelector('.edition-header').getBoundingClientRect().bottom,
    contentTop:lead.querySelector('.entry-content').getBoundingClientRect().top
  };
  const link=title.querySelector('a');
  const markup=link.innerHTML;
  result.overflowing=[markup,...titles].flatMap((html,i)=>{link.innerHTML=html;return overflow()?[i]:[];});
  link.innerHTML=markup;
  entry(ids.olderLead).hidden=true;
  result.filtered=state();
  entry(ids.olderLead).hidden=false;
  const anchor=lead.querySelector('.entry-thumb');
  anchor.classList.remove('entry-tile');
  result.pictured=state();
  return result;
}

function render(fixture,widths){
  const titles=[
    'SuperCalifragilisticExpialidociousWorkflow',
    'アプリケーションプログラミングインターフェースオーケストレーション',
    '大規模言語モデル評価基盤構築運用自動化支援環境整備計画',
    'オンチェーン化されたら？'
  ].map(text=>titleMarkup([text],value=>value));
  const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
  const script=`const probe=${probe};const {html,ids,titles}=${json({...fixture,titles})};
const results=${json(widths)}.map(width=>{
  const frame=document.body.appendChild(document.createElement('iframe'));
  frame.style.cssText='border:0;height:900px;width:'+width+'px';
  const doc=frame.contentDocument;doc.open();doc.write(html);doc.close();
  const result=probe({ids,titles},doc);
  frame.remove();
  return {width,...result};
});
document.querySelector('pre').textContent=encodeURIComponent(JSON.stringify(results));`;
  const page=path.join(fixture.dir,'page.html');
  fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><body><pre></pre><script>${script}</script>`);
  const dom=execFileSync(chrome,['--headless','--disable-gpu','--no-sandbox','--hide-scrollbars',`--user-data-dir=${path.join(fixture.dir,'profile')}`,'--dump-dom',`file://${page}`],{encoding:'utf8',timeout:300000,stdio:['ignore','pipe','ignore'],maxBuffer:1<<24});
  return JSON.parse(decodeURIComponent(dom.match(/<pre>([^<]+)<\/pre>/)[1]));
}

test('a newest lead without a picture shows its title and summary large instead of the cover',{skip:chrome?false:'no local Chrome (set CHROME_PATH)'},()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lead-without-image-'));
  try{
    const widths=[256,299,320,360,390,600,700,759,768,960,1280];
    const results=render({dir,...buildWithoutPictures(dir)},widths);
    assert.equal(results.length,widths.length);
    for(const {width,alone,others,headerBottom,contentTop,overflowing,filtered,pictured} of results){
      assert.equal(alone.tile,false,`${width}: no cover on the newest lead`);
      assert.ok(others.length&&others.every(Boolean),`${width}: other works keep their cover`);
      assert.ok(contentTop>=headerBottom,`${width}: the lead stays below the month heading`);
      assert.deepEqual(overflowing,[],`${width}: no title spills`);
      assert.ok(alone.titleSize>=pictured.titleSize&&alone.summarySize>=pictured.summarySize,`${width}: never smaller than a pictured lead`);
      if(width>=320)assert.ok(alone.titleSize>pictured.titleSize&&alone.summarySize>pictured.summarySize,`${width}: larger than a pictured lead (${alone.titleSize}/${pictured.titleSize})`);
      assert.equal(filtered.tile,true,`${width}: the cover returns while filtering`);
      assert.equal(filtered.titleSize,18,`${width}: filtered matches share one size`);
      assert.equal(filtered.display,width>=600?'grid':'block',`${width}: filtered matches share one frame`);
      assert.equal(pictured.tile,true,`${width}: a pictured lead shows its picture`);
    }
  }finally{
    fs.rmSync(dir,{recursive:true,force:true});
  }
});

test('a newest lead whose picture already shows its title is led by the title, like a drawn cover',{skip:chrome?false:'no local Chrome (set CHROME_PATH)'},()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lead-titled-picture-'));
  try{
    const widths=[390,700,1280];
    const [qiita,note]=['Qiita','note'].map(platform=>{
      const site=path.join(dir,platform);
      return render({dir:site,...buildWithPicture(site,platform)},widths);
    });
    for(const [i,width] of widths.entries()){
      assert.equal(qiita[i].alone.tile,false,`${width}: a picture with the title in it is not shown beside the same title`);
      assert.equal(note[i].alone.tile,true,`${width}: a header picture is shown`);
      assert.ok(qiita[i].alone.titleSize>note[i].alone.titleSize&&qiita[i].alone.summarySize>note[i].alone.summarySize,`${width}: larger than beside a picture (${qiita[i].alone.titleSize}/${note[i].alone.titleSize})`);
      assert.equal(qiita[i].filtered.tile,true,`${width}: the picture returns while filtering`);
      assert.equal(qiita[i].filtered.titleSize,18,`${width}: filtered matches share one size`);
    }
  }finally{
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
