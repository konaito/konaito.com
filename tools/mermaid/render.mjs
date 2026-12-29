// Regenerates the committed SVG for the reviewed Mermaid diagrams. Not part of the normal build.
// Needs network access for the pinned npm package and a local Chrome (CHROME_PATH to override).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {readArticleContent} from '../../content-model.mjs';
import {mermaidDiagrams, mermaidSources} from '../../article-diagrams.mjs';

const chrome=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'konaito-mermaid-'));
const puppeteer=path.join(work,'puppeteer.json');
fs.writeFileSync(puppeteer,JSON.stringify({executablePath:chrome}));
const settings=path.join(work,'mermaid.json');
fs.writeFileSync(settings,JSON.stringify({theme:'neutral',deterministicIds:true,htmlLabels:false,fontFamily:'-apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif',sequence:{useMaxWidth:false}}));

for(const body of readArticleContent(new URL('../../',import.meta.url))){
  for(const source of mermaidSources(body.html)){
    const diagram=mermaidDiagrams[source.hash];
    if(!diagram)throw new Error(`Unreviewed Mermaid source in ${body.id}: ${source.hash}`);
    const input=path.join(work,'input.mmd');
    fs.writeFileSync(input,source.text);
    const output=new URL(`../../assets/media/${diagram.file}`,import.meta.url).pathname;
    fs.mkdirSync(path.dirname(output),{recursive:true});
    execFileSync('npm',['exec','--yes','--package=@mermaid-js/mermaid-cli@11.12.0','--','mmdc','-i',input,'-o',output,'-p',puppeteer,'-c',settings,'-b','white'],{stdio:'inherit',cwd:work});
    console.log(output,fs.readFileSync(output,'utf8').match(/viewBox="([^"]+)"/)?.[1]);
  }
}
fs.rmSync(work,{recursive:true,force:true});
