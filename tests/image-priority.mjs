import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findImage,ogImageURL} from '../image-source.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));

const note={platform:'note',url:'https://note.com/a/n/n1'};
const x={platform:'X',url:'https://x.com/a/status/1'};
const qiita={platform:'Qiita',url:'https://qiita.com/a/items/q1'};
const article={id:'sample',sources:[note,x,qiita]};
const noteAPI='https://note.com/api/v3/notes/n1';
const xAPI='https://api.fxtwitter.com/status/1';
const page=image=>new Response(image?`<meta data-x="1" property="og:image" content="${image}">`:'<title>no tags</title>');
const picture=()=>new Response(Buffer.from('picture'));
const eyecatch=url=>new Response(JSON.stringify({data:{eyecatch:url}}));
const refused=()=>new Response('',{status:403});

async function run(responses,options={},subject=article){
  const requested=[];
  const get=async url=>{
    requested.push(url);
    assert.ok(Object.hasOwn(responses,url),`Unexpected request: ${url}`);
    return responses[url]();
  };
  const result=await findImage(subject,{get,excluded:{},...options});
  return {requested,...result};
}

const header=await run({[noteAPI]:()=>eyecatch('https://img/header'),'https://img/header':picture});
assert.deepEqual([header.image.from,header.image.platform,header.image.source],['header','note','https://img/header']);
assert.deepEqual(header.requested,[noteAPI,'https://img/header'],'A header picture ends the search');

const none={[noteAPI]:()=>eyecatch(null),[xAPI]:()=>new Response('{"tweet":{}}')};
const fromNote=await run({...none,[note.url]:()=>page('https://img/note'),'https://img/note':picture});
assert.deepEqual([fromNote.image.from,fromNote.image.platform],['ogp','note'],'Then the social picture of the page');

const order=await run({...none,[note.url]:()=>page(),[qiita.url]:()=>page(),[x.url]:()=>page()});
assert.equal(order.image,null,'No picture anywhere leaves the drawn cover');
assert.deepEqual(order.requested,[noteAPI,xAPI,note.url,qiita.url,x.url],'Pages are tried note, Qiita, X');
assert.deepEqual(order.notes,['note: no image','Qiita: no image','X: no image']);

const denied=await run({[noteAPI]:refused,[xAPI]:refused,[qiita.url]:()=>page('https://img/q?a=1&amp;b=2'),'https://img/q?a=1&b=2':picture});
assert.deepEqual([denied.image.platform,denied.image.source],['Qiita','https://img/q?a=1&b=2']);
assert.deepEqual(denied.requested,[noteAPI,xAPI,qiita.url,'https://img/q?a=1&b=2'],'A platform that refused is not asked again by another way');
assert.deepEqual(denied.notes,['note: refused (HTTP 403)','X: refused (HTTP 403)']);

const excluded=await run({[note.url]:()=>page('https://img/note'),'https://img/note':picture},{pageOnly:true});
assert.equal(excluded.image.from,'ogp');
const withdrawn=await run({},{excluded:{sample:'asked to remove'}});
assert.deepEqual([withdrawn.image,withdrawn.requested],[null,[]],'A withdrawn picture is never fetched again');

assert.equal(ogImageURL('<meta content="https://img/a" property="og:image">'),'https://img/a');
assert.equal(ogImageURL('<meta property="og:image:width" content="1200">'),null);

// The build picks from committed files alone, and a line in the record brings the drawn cover back.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'image-priority-'));
try{
  fs.cpSync(root,dir,{recursive:true,filter:source=>!['.git','dist','node_modules'].includes(path.basename(source))});
  const readJSON=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
  const writeJSON=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value));
  const build=()=>execFileSync(process.execPath,['build.mjs'],{cwd:dir,stdio:'ignore'});
  const read=name=>fs.readFileSync(path.join(dir,'dist',name),'utf8');
  const entry=(html,id)=>html.match(new RegExp(`<article [^>]*id="${id}"[\\s\\S]*?</article>`))[0];
  const manifest=readJSON('header-images.json');
  const [headerID,otherID]=Object.keys(manifest).filter(id=>manifest[id].platform==='note'&&manifest[id].from!=='ogp');
  const qiitaID='grokbot-task-app';
  manifest[qiitaID]={...manifest[otherID],platform:'Qiita',from:'ogp',alt:''};
  writeJSON('header-images.json',manifest);

  writeJSON('header-image-excludes.json',{});
  build();
  for(const id of [headerID,qiitaID])assert.match(entry(read('index.html'),id),/<img /,`${id}: picture while nothing is withdrawn`);
  assert.match(entry(read('index.html'),qiitaID),/<img data-titled /,'A Qiita picture carries its title');
  assert.doesNotMatch(entry(read('index.html'),headerID),/data-titled/,'A header picture does not');
  assert.match(read(`articles/${qiitaID}/index.html`),/<div class="header-image"><img data-titled [^>]*sizes="[^"]*300px"/);

  writeJSON('header-image-excludes.json',{[headerID]:'asked to remove'});
  build();
  assert.doesNotMatch(entry(read('index.html'),headerID),/<img /,'Withdrawn picture leaves the list');
  assert.match(entry(read('index.html'),headerID),/class="entry-thumb entry-tile" data-tile="\w+"/);
  assert.match(read(`articles/${headerID}/index.html`),/<div class="header-cover entry-tile"/);
  assert.ok(!fs.existsSync(path.join(dir,'dist/headers',manifest[headerID].large.file)),'and is not published');
}finally{
  fs.rmSync(dir,{recursive:true,force:true});
}
console.log('Picture priority: header, then social picture (note, Qiita, X), then drawn cover; withdrawn pictures stay covers.');
