// Adds one article's picture to assets/headers/ and header-images.json. macOS only (uses sips).
// Takes the header picture, or else the OGP picture of the original page. With neither, nothing is added
// and the build draws a cover.
// Usage: node scripts/import-header-image.mjs <article-id> [--ogp] [--platform note|Qiita|X] [--alt <text>]
//        [--source <picture-url>] [--file <path>]
// --ogp: skip the header picture. --source or --file: use this picture (needs --platform unless note or X).
// --alt: the words drawn in the picture when they differ from the title. Shown only on the article page.
// Look at the picture before committing it. Record withdrawn pictures in header-image-excludes.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {stripJpegMetadata} from '../header-images.mjs';
import {findImage} from '../image-source.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const readJSON=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const [id,...rest]=process.argv.slice(2);
const options=Object.fromEntries(rest.join('\0').split('--').filter(Boolean).map(part=>part.split('\0').filter(Boolean)));
const article=readJSON('articles.json').find(a=>a.id===id);
if(!article)throw new Error(`Unknown article: ${id}`);
const excluded=readJSON('header-image-excludes.json');
if(Object.hasOwn(excluded,id))throw new Error(`${id} is excluded: ${excluded[id]}`);
const sources=article.sources.filter(s=>!options.platform||s.platform===options.platform);
if(!sources.length)throw new Error(`${id} has no ${options.platform} source.`);

const get=url=>fetch(url,{signal:AbortSignal.timeout(30000)});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'konaito-header-'));
async function chosen(){
  if(options.file||options.source){
    const platform=options.platform??sources.find(s=>['note','X'].includes(s.platform))?.platform;
    if(!platform)throw new Error(`${id}: name the platform of this picture with --platform.`);
    const from='ogp' in options?'ogp':'header';
    if(options.file)return {from,platform,source:options.source??sources.find(s=>s.platform===platform).url,input:path.resolve(options.file)};
    const response=await get(options.source);
    if(!response.ok)throw new Error(`${options.source}: HTTP ${response.status}`);
    return {from,platform,source:options.source,bytes:Buffer.from(await response.arrayBuffer())};
  }
  const {image,notes}=await findImage({...article,sources},{get,excluded,pageOnly:'ogp' in options});
  for(const note of notes)console.log(`${id}: ${note}`);
  return image;
}
const image=await chosen();
if(!image){
  fs.rmSync(work,{recursive:true,force:true});
  console.log(`${id}: no picture; the build draws a cover.`);
  process.exit(0);
}
const input=image.input??path.join(work,'original');
if(image.bytes)fs.writeFileSync(input,image.bytes);
const dimensions=file=>{
  const output=execFileSync('sips',['-g','pixelWidth','-g','pixelHeight',file],{encoding:'utf8'});
  return {width:Number(output.match(/pixelWidth: (\d+)/)[1]),height:Number(output.match(/pixelHeight: (\d+)/)[1])};
};
const directory=path.join(root,'assets/headers');
fs.mkdirSync(directory,{recursive:true});
const manifest=fs.existsSync(path.join(root,'header-images.json'))?readJSON('header-images.json'):{};
const entry={platform:image.platform,source:image.source,alt:options.alt??manifest[id]?.alt??'',...(image.from==='ogp'&&{from:'ogp'})};
for(const [size,limit] of [['small',720],['large',1120]]){
  const file=`${id}-${size}.jpg`;
  const converted=path.join(work,file);
  execFileSync('sips',['--matchTo','/System/Library/ColorSync/Profiles/sRGB Profile.icc','-s','format','jpeg','-s','formatOptions',size==='large'?'60':'55','--resampleWidth',String(Math.min(limit,dimensions(input).width)),input,'--out',converted],{stdio:'ignore'});
  fs.writeFileSync(path.join(directory,file),stripJpegMetadata(fs.readFileSync(converted)));
  entry[size]={file,...dimensions(path.join(directory,file))};
}
manifest[id]=entry;
fs.writeFileSync(path.join(root,'header-images.json'),JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b,'en'))),null,2)+'\n');
fs.rmSync(work,{recursive:true,force:true});
console.log(`${id}: ${image.platform} ${image.from==='ogp'?'OGP':'header'} picture added (${entry.small.width}x${entry.small.height}, ${entry.large.width}x${entry.large.height}).`);
