import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root=new URL('../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');
test('the newest month heading carries one decorative drawing that is shipped',()=>{
  const home=read('dist/index.html');
  const art=[...home.matchAll(/<img class="skyline" src="([^"?]+)\?v=[^"]+"[^>]*>/g)];
  assert.equal(art.length,1);
  assert.match(art[0][0],/ alt=""/);
  assert.match(art[0][1],/bonkei\.svg$/);
  assert.equal(read('dist/bonkei.svg'),read('assets/bonkei.svg'));
});

test('the drawing is light, self-contained and still',()=>{
  const svg=read('assets/bonkei.svg');
  assert.ok(Buffer.byteLength(svg)<16000);
  assert.match(svg,/viewBox="0 0 680 140"/);
  assert.doesNotMatch(svg,/<(script|image|foreignObject|text|animate|style)\b|@import|href="(?!#)|url\((?!#)/);
});
