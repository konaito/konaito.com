import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readArticleContent} from '../content-model.mjs';

const root=new URL('../',import.meta.url);
const excluded=JSON.parse(fs.readFileSync(new URL('body-image-excludes.json',root),'utf8'));
const bodies=readArticleContent(root);
const content=JSON.stringify(bodies);
const dist=new URL('dist/',root);
const built=fs.readdirSync(dist,{recursive:true}).filter(name=>/\.(html|xml|css|js|svg)$/.test(name)).map(name=>[name,fs.readFileSync(new URL(name,dist),'utf8')]);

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
  const page=fs.readFileSync(new URL(`articles/${id}/index.html`,dist),'utf8');
  const notices=page.split(`<p class="media-fallback"><a href="${body.sourceUrl}" rel="noopener noreferrer">画像は掲載元の記事で見られます</a></p>`).length-1;
  assert.equal(notices,Object.keys(images).length,`${id}: each removed picture points to the source article`);
}
console.log(`Body images: ${count} excluded, none stored or published.`);
