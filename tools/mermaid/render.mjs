// Regenerates the committed SVGs for the reviewed Mermaid diagrams. Not part of the normal build.
// Needs network access for the pinned npm package and a local Chrome (CHROME_PATH to override).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {readArticleContent} from '../../content-model.mjs';
import {mermaidDiagrams,mermaidSources} from '../../article-diagrams.mjs';
import {breakLabels,layouts} from './layouts.mjs';

const chrome=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'konaito-mermaid-'));
const puppeteer=path.join(work,'puppeteer.json');
fs.writeFileSync(puppeteer,JSON.stringify({executablePath:chrome}));

// Mermaid leaves a self-message loop on the last lifeline outside its own bounds, so the right edge is widened here.
function padRight(file,pad){
  const svg=fs.readFileSync(file,'utf8');
  const [x,y,width,height]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  fs.writeFileSync(file,svg.replace(/<svg[^>]*>/,tag=>tag
    .replace(/viewBox="[^"]+"/,`viewBox="${x} ${y} ${width+pad} ${height}"`)
    .replace(/ width="[^"%]+"/,` width="${width+pad}"`)));
  return {width:Math.ceil(width+pad),height:Math.ceil(height)};
}

for(const body of readArticleContent(new URL('../../',import.meta.url))){
  for(const source of mermaidSources(body.html)){
    const diagram=mermaidDiagrams[source.hash];
    if(!diagram)throw new Error(`Unreviewed Mermaid source in ${body.id}: ${source.hash}`);
    for(const [name,{sequence,padding,breaks}] of Object.entries(layouts[source.hash])){
      const input=path.join(work,'input.mmd');
      fs.writeFileSync(input,breakLabels(source.text,breaks));
      const settings=path.join(work,`${name}.json`);
      fs.writeFileSync(settings,JSON.stringify({theme:'neutral',deterministicIds:true,htmlLabels:false,fontSize:14,fontFamily:'-apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif',sequence:{useMaxWidth:false,...sequence}}));
      const output=new URL(`../../assets/media/${diagram[name].file}`,import.meta.url).pathname;
      fs.mkdirSync(path.dirname(output),{recursive:true});
      execFileSync('npm',['exec','--yes','--package=@mermaid-js/mermaid-cli@11.12.0','--','mmdc','-i',input,'-o',output,'-p',puppeteer,'-c',settings,'-b','white'],{stdio:'inherit',cwd:work});
      const size=padRight(output,padding);
      console.log(`${diagram[name].file}: record width:${size.width},height:${size.height} in article-diagrams.mjs`);
    }
  }
}
fs.rmSync(work,{recursive:true,force:true});
