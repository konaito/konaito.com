import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readArticleContent} from '../content-model.mjs';
import {mermaidDiagrams,mermaidSources} from '../article-diagrams.mjs';
import {breakLabels,layouts} from '../tools/mermaid/layouts.mjs';

// Narrowest width each layout is shown at: inside the frame at a 1120px window (wide) and at a 390px window (narrow). Narrower phones are below 12px.
const narrowestColumn={wide:653,narrow:352};
const squeeze=s=>s.replace(/&lt;/g,'<').replace(/&amp;/g,'&').replace(/\s+/g,'');
let checked=0;
for(const source of readArticleContent(new URL('../',import.meta.url)).flatMap(body=>mermaidSources(body.html))){
  const labels=[...source.text.matchAll(/(?::| as) +(.+)$/gm)].map(m=>squeeze(m[1]));
  const messages=[...source.text.matchAll(/(?:>>[^:\n]*|Note [^:\n]*): +(.+)$/gm)].map(m=>squeeze(m[1]));
  for(const [name,column] of Object.entries(narrowestColumn)){
    const {file,width,height}=mermaidDiagrams[source.hash][name];
    breakLabels(source.text,layouts[source.hash][name].breaks);
    const svg=fs.readFileSync(new URL(`../assets/media/${file}`,import.meta.url),'utf8');
    assert.ok(!/<(?:script|foreignObject)\b|@import|url\(\s*['"]?https?:/i.test(svg),`${file}: runs and loads nothing`);
    const [,,boxWidth,boxHeight]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.deepEqual([width,height],[Math.ceil(boxWidth),Math.ceil(boxHeight)],`${file}: recorded size`);
    const smallest=Math.min(...[...svg.matchAll(/font-size: ?([\d.]+)px/g)].map(m=>Number(m[1])));
    const shown=smallest*Math.min(1,column/boxWidth);
    assert.ok(shown>=12,`${file}: text stays readable (${shown.toFixed(2)}px)`);
    const text=squeeze([...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m=>m[1].replace(/<[^>]+>/g,'')).join(''));
    for(const label of labels)assert.ok(text.includes(label),`${file}: keeps the label ${label}`);
    const drawn=[...svg.matchAll(/<text\b[^>]*\sy="([\d.]+)"[^>]*class="(?:messageText|noteText)"[^>]*>([\s\S]*?)<\/text>/g)].sort((a,b)=>a[1]-b[1]).map(m=>m[2].replace(/<[^>]+>/g,'')).join('');
    assert.equal(squeeze(drawn),messages.join(''),`${file}: the same messages in the same order`);
    checked++;
  }
}
assert.ok(checked>0);
console.log(`Diagrams: ${checked} layouts keep the wording and order and stay at 12px or more.`);
