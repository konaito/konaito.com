// Adds one article's header image to assets/headers/ and header-images.json. macOS only (uses sips).
// Usage: node scripts/import-header-image.mjs <article-id> [--platform note|X] [--alt <text>] [--file <path> --source <url>]
// --alt: the words drawn in the picture when they differ from the title. Shown only on the article page.
// Look at the picture before committing it. Add ids that must not be shown to header-image-excludes.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {stripJpegMetadata} from '../header-images.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const readJSON=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const [id,...rest]=process.argv.slice(2);
const options=Object.fromEntries(rest.join('\0').split('--').filter(Boolean).map(part=>part.split('\0').filter(Boolean)));
const article=readJSON('articles.json').find(a=>a.id===id);
if(!article)throw new Error(`Unknown article: ${id}`);
const excluded=readJSON('header-image-excludes.json');
if(Object.hasOwn(excluded,id))throw new Error(`${id} is excluded: ${excluded[id]}`);
// Qiita's generated cards are deliberately not a source.
const source=article.sources.find(s=>options.platform?s.platform===options.platform:['note','X'].includes(s.platform));
if(!source||!['note','X'].includes(source.platform))throw new Error(`${id} has no note or X source.`);

const fetchOK=async url=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(`${url}: HTTP ${response.status}`);
  return response;
};
async function imageURL(){
  if(source.platform==='note'){
    const key=source.url.match(/\/n\/(\w+)/)[1];
    const {data}=await (await fetchOK(`https://note.com/api/v3/notes/${key}`)).json();
    // Gallery pictures belong to other people and note asks not to reuse them elsewhere.
    if(data.stock_photo)throw new Error(`${id}: the header is from note's photo gallery. Add it to header-image-excludes.json.`);
    return data.eyecatch;
  }
  const status=source.url.match(/status\/(\d+)/)[1];
  return (await (await fetchOK(`https://api.fxtwitter.com/status/${status}`)).json()).tweet?.article?.cover_media?.media_info?.original_img_url;
}

const work=fs.mkdtempSync(path.join(os.tmpdir(),'konaito-header-'));
let input=options.file&&path.resolve(options.file);
const origin=options.source||(options.file?source.url:await imageURL());
if(!input){
  if(!origin)throw new Error(`${id}: ${source.platform} has no header image.`);
  input=path.join(work,'original');
  fs.writeFileSync(input,Buffer.from(await (await fetchOK(origin)).arrayBuffer()));
}
const dimensions=file=>{
  const output=execFileSync('sips',['-g','pixelWidth','-g','pixelHeight',file],{encoding:'utf8'});
  return {width:Number(output.match(/pixelWidth: (\d+)/)[1]),height:Number(output.match(/pixelHeight: (\d+)/)[1])};
};
const directory=path.join(root,'assets/headers');
fs.mkdirSync(directory,{recursive:true});
const manifest=fs.existsSync(path.join(root,'header-images.json'))?readJSON('header-images.json'):{};
const entry={platform:source.platform,source:origin,alt:options.alt??manifest[id]?.alt??''};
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
console.log(`${id}: ${source.platform} image added (${entry.small.width}x${entry.small.height}, ${entry.large.width}x${entry.large.height}).`);
