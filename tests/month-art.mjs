import assert from 'node:assert/strict';
import fs from 'node:fs';

const root=new URL('../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');
const home=read('dist/index.html');
const art=[...home.matchAll(/<img class="skyline" src="([^"?]+)\?v=[^"]+"[^>]*>/g)];
assert.equal(art.length,1,'Only the newest month heading carries the drawing');
assert.match(art[0][0],/ alt=""/);
assert.match(art[0][1],/bonkei\.svg$/);
assert.doesNotMatch(home,/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*<img class="skyline"/,'The drawing is not a link');
assert.doesNotMatch(home,/tokyo\.svg/);
assert.ok(!fs.existsSync(new URL('dist/tokyo.svg',root)));
const narrow=home.match(/<picture><source media="([^"]+)" srcset="([^"?]+)\?v=[^"]+" width="340" height="140"><img class="skyline"/);
assert.ok(narrow,'Narrow screens get their own composition');
assert.equal(narrow[1],'(max-width:599px)');
assert.match(narrow[2],/bonkei-narrow\.svg$/);
for(const [name,width] of [['bonkei.svg',680],['bonkei-narrow.svg',340]]){
  const svg=read(`assets/${name}`);
  assert.equal(read(`dist/${name}`),svg);
  assert.ok(Buffer.byteLength(svg)<16000,name);
  assert.ok(svg.includes(`viewBox="0 0 ${width} 140"`),name);
  assert.doesNotMatch(svg,/<(script|image|foreignObject|text|animate|style)\b|@import|href="(?!#)|url\((?!#)/);
}
const css=read('assets/style.css');
assert.doesNotMatch(css,/\.skyline\{[^}]*(position:absolute|(?<!-)left:|animation|transition)/,'The drawing takes its own space beside or under the heading text');
console.log('Month art: two decorative, self-contained drawings; neither overlaps the heading text.');
