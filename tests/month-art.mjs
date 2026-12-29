import assert from 'node:assert/strict';
import fs from 'node:fs';

const root=new URL('../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');
const art=[...read('dist/index.html').matchAll(/<img class="skyline" src="([^"?]+)\?v=[^"]+"[^>]*>/g)];
assert.equal(art.length,1,'Only the newest month heading carries the drawing');
assert.match(art[0][0],/ alt=""/);
assert.match(art[0][1],/bonkei\.svg$/);
const svg=read('assets/bonkei.svg');
assert.equal(read('dist/bonkei.svg'),svg);
assert.ok(Buffer.byteLength(svg)<16000);
assert.match(svg,/viewBox="0 0 680 140"/);
assert.doesNotMatch(svg,/<(script|image|foreignObject|text|animate|style)\b|@import|href="(?!#)|url\((?!#)/);
console.log('Month art: one decorative, self-contained drawing under 16 kB.');
