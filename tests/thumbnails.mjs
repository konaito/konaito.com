import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareArticles,categoryNames} from '../article-model.mjs';
import {readHeaderImages} from '../header-images.mjs';
import {cover,textWidth,layoutTitle,renderCover} from '../thumbnail.mjs';

const read=name=>fs.readFileSync(new URL(`../${name}`,import.meta.url),'utf8');
const articles=prepareArticles(JSON.parse(read('articles.json')));
const phrases=JSON.parse(read('title-phrases.json'));
const cardTitles=JSON.parse(read('social-card-titles.json'));
const images=readHeaderImages();
const measure=cover.width-2*cover.padding;
const compact=text=>text.replace(/\s/g,'');
const fits=({lines,size},label)=>{
  assert.ok(lines.length<=cover.maxLines&&size>=cover.minSize,`${label}: ${lines.length} lines at ${size}`);
  for(const line of lines)assert.ok(textWidth(line)*size<=measure+.01,`${label}: line fits: ${line}`);
};

// Every title, with and without the hand-picked breaks, so that a picture can be withdrawn at any time.
const shortened=[];
for(const article of articles){
  for(const preferred of [cardTitles[article.id],undefined]){
    const result=layoutTitle(article.title,phrases[article.id].phrases,preferred);
    fits(result,article.id);
    const set=compact(result.lines.join(''));
    if(result.truncated){
      assert.ok(set.endsWith('…')&&compact(article.title).startsWith(set.slice(0,-1)),`${article.id}: a shortened title is the start of the title`);
      if(preferred&&!images.has(article.id))shortened.push(article.id);
    }else assert.equal(set,compact(article.title),`${article.id}: no character lost`);
  }
}

const long='省略の道を確かめる長い題名——'+'読みやすさを保つために、'.repeat(8);
const cut=layoutTitle(long,[long]);
fits(cut,'long title');
assert.ok(cut.truncated&&cut.lines.join('')==='省略の道を確かめる長い題名…','A title that cannot fit drops its subtitle whole');
for(const title of ['あ','区切りの無い'.repeat(30),'unbroken'.repeat(30)]){
  const result=layoutTitle(title);
  fits(result,title.slice(0,8));
}

const sample={id:'sample',title:'<b> & "quoted"',primaryCategory:'life'};
assert.ok(!renderCover(sample,[sample.title]).includes('<b>'),'Titles are escaped');

const home=read('dist/index.html');
const tileFor=(html,id)=>html.match(new RegExp(`<article [^>]*id="${id}"[\\s\\S]*?</article>`))[0].match(/<a class="entry-thumb entry-tile"[^>]*>[\s\S]*?<\/a>/)?.[0];
const uncovered=articles.filter(article=>!images.has(article.id));
for(const article of uncovered){
  const svg=renderCover(article,phrases[article.id].phrases,cardTitles[article.id]);
  const tile=tileFor(home,article.id);
  assert.ok(tile.includes(svg)&&/ tabindex="-1" aria-hidden="true">/.test(tile),`${article.id}: silent cover in the list`);
  assert.ok(svg.includes(`>${categoryNames[article.primaryCategory]}</text>`),`${article.id}: theme name`);
  assert.ok(read(`dist/articles/${article.id}/index.html`).includes(`<div class="header-cover entry-tile" data-tile="${article.primaryCategory}" aria-hidden="true">${svg}</div>`),`${article.id}: cover on its page`);
  for(const category of article.categories)assert.ok(read(`dist/themes/${category}/index.html`).includes(svg),`${article.id}: cover on the theme page`);
}
for(const article of images.keys())assert.equal(tileFor(home,article),undefined);
for(const article of articles){
  const page=read(`dist/articles/${article.id}/index.html`);
  const related=page.match(/<ul class="related-reading">([\s\S]*?)<\/ul>/)[1];
  const items=related.match(/<li>[\s\S]*?<\/li>/g)||[];
  for(const item of items)assert.ok(/^<li><a class="entry-thumb(?: entry-tile)?"[^>]* tabindex="-1" aria-hidden="true">(?:<img [^>]* alt=""|<svg )/.test(item),`${article.id}: every related item has a silent picture or cover`);
}
console.log(`Covers: ${uncovered.length} articles without a picture show one; ${shortened.length} of their titles shortened${shortened.length?` (${shortened.join(', ')})`:''}.`);
