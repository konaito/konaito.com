import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readArticleContent} from '../content-model.mjs';

const noticeFor=url=>`<p class="media-fallback"><a href="${url}" rel="noopener noreferrer">画像は掲載元の記事で見られます</a></p>`;

function checkBodyImages(excluded,bodies,built){
  const content=JSON.stringify(bodies);
  let count=0;
  for(const [id,images] of Object.entries(excluded)){
    const body=bodies.find(b=>b.id===id);
    assert.ok(body,`${id}: exclusion names a known article`);
    for(const [key,reason] of Object.entries(images)){
      assert.ok(reason,`${id}: ${key} has a reason`);
      assert.ok(!content.includes(key),`${id}: ${key} is not in any stored body`);
      for(const [name,text] of built)assert.ok(!text.includes(key),`${name}: ${key} is not published`);
      count++;
    }
    const page=built.find(([name])=>name===`articles/${id}/index.html`)?.[1]??'';
    assert.equal(page.split(noticeFor(body.sourceUrl)).length-1,Object.keys(images).length,`${id}: each removed picture points to the source article`);
  }
  return count;
}

const listed={sample:{'fixture-key':'試験用'}};
const removed=[{id:'sample',sourceUrl:'https://example.com/source',html:noticeFor('https://example.com/source')}];
const kept=[{...removed[0],html:'<img src="https://example.com/fixture-key.png">'}];
const publish=bodies=>bodies.map(b=>[`articles/${b.id}/index.html`,b.html]);
assert.equal(checkBodyImages({},kept,publish(kept)),0);
assert.equal(checkBodyImages(listed,removed,publish(removed)),1);
assert.throws(()=>checkBodyImages(listed,kept,publish(removed)),/is not in any stored body/);
assert.throws(()=>checkBodyImages(listed,removed,publish(kept)),/is not published/);
assert.throws(()=>checkBodyImages(listed,removed,[['articles/sample/index.html','']]),/points to the source article/);
assert.throws(()=>checkBodyImages({sample:{'fixture-key':''}},removed,publish(removed)),/has a reason/);
assert.throws(()=>checkBodyImages({missing:{}},removed,publish(removed)),/names a known article/);

const root=new URL('../',import.meta.url);
const excluded=JSON.parse(fs.readFileSync(new URL('body-image-excludes.json',root),'utf8'));
const dist=new URL('dist/',root);
const built=fs.readdirSync(dist,{recursive:true}).filter(name=>/\.(html|xml|css|js|svg)$/.test(name)).map(name=>[name,fs.readFileSync(new URL(name,dist),'utf8')]);
const count=checkBodyImages(excluded,readArticleContent(root),built);
console.log(`Body images: ${count} excluded, none stored or published.`);
