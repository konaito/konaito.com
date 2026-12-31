import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readHeaderImages,stripJpegMetadata,jpegMarkers} from '../header-images.mjs';

const read=name=>fs.readFileSync(new URL(`../${name}`,import.meta.url));
const manifest=JSON.parse(read('header-images.json'));
const excluded=JSON.parse(read('header-image-excludes.json'));
const articles=JSON.parse(read('articles.json'));
const ids=new Set(articles.map(a=>a.id));
assert.ok(Object.keys(excluded).every(id=>ids.has(id)&&excluded[id]),'Every exclusion names a known article and a reason');
assert.ok(Object.keys(manifest).every(id=>ids.has(id)));
assert.deepEqual(Object.keys(manifest).filter(id=>Object.hasOwn(excluded,id)),[],'Excluded pictures are not in the repository');
const files=Object.values(manifest).flatMap(image=>[image.small,image.large]);
assert.deepEqual(fs.readdirSync(new URL('../assets/headers/',import.meta.url)).sort(),files.map(size=>size.file).sort(),'No unlisted image files');
const isMetadata=marker=>(marker>=0xe1&&marker<=0xef)||marker===0xfe;
for(const size of files){
  const bytes=read(`assets/headers/${size.file}`);
  assert.ok(!jpegMarkers(bytes).some(isMetadata),`${size.file}: no metadata segments`);
  assert.ok(bytes.length<(size.width<=720?120000:250000),`${size.file}: stays light (${bytes.length})`);
  const frame=bytes.indexOf(Buffer.from([0xff,0xc0]))>=0?bytes.indexOf(Buffer.from([0xff,0xc0])):bytes.indexOf(Buffer.from([0xff,0xc2]));
  assert.deepEqual([bytes.readUInt16BE(frame+7),bytes.readUInt16BE(frame+5)],[size.width,size.height],`${size.file}: recorded dimensions`);
}
// List frames are up to about 360 CSS px wide, so the list file has to hold twice that for dense screens.
for(const [id,image] of Object.entries(manifest))assert.equal(image.small.width,720,`${id}: list image width`);

const exif=Buffer.from([0xff,0xd8, 0xff,0xe0,0,4,1,2, 0xff,0xe1,0,4,9,9, 0xff,0xfe,0,3,7, 0xff,0xda,0,2,5,0xff,0xd9]);
assert.deepEqual(jpegMarkers(stripJpegMetadata(exif)),[0xe0,0xda],'Location and camera data are removed');

const home=read('dist/index.html').toString();
const shown=readHeaderImages();
const first=home.match(/<article [^>]*id="([^"]+)"/)[1];
for(const article of articles){
  const entry=home.match(new RegExp(`<article [^>]*id="${article.id}"[\\s\\S]*?</article>`))[0];
  const tags=entry.match(/<img [^>]*>/g)||[];
  assert.equal(tags.length,shown.has(article.id)?1:0,`${article.id}: picture or tile`);
  assert.equal(entry.includes('entry-tile'),!shown.has(article.id));
  for(const tag of tags)assert.ok(new RegExp(` width="\\d+" height="\\d+" alt="" loading="${article.id===first?'eager':'lazy'}"`).test(tag)&&!/https?:/.test(tag),`${article.id}: sized, lazy below the first, silent and served by this site`);
}
for(const [id,image] of shown){
  const page=read(`dist/articles/${id}/index.html`).toString();
  assert.equal(page.match(/<div class="header-image"><img [^>]* alt="([^"]*)"/)[1],image.alt,`${id}: article image text`);
  assert.notEqual(image.alt,articles.find(a=>a.id===id).title,`${id}: the heading is not read twice`);
}
for(const tile of home.match(/<a class="entry-thumb entry-tile"[^>]*>/g)??[])assert.match(tile,/ data-tile="(work|life|society|experiment)"/,'Every cover without a picture names its theme motif');
console.log(`Header images: ${shown.size} shown, ${articles.length-shown.size} tiles, ${Object.keys(excluded).length} excluded, no metadata.`);
