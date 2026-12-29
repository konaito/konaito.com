import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { prepareArticles, categoryNames } from '../article-model.mjs';
import { publicationGenres } from '../publication-chart.mjs';
const input=JSON.parse(fs.readFileSync(new URL('../articles.json',import.meta.url),'utf8'));
const articles=prepareArticles(input);
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const entries=[...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(match=>match[0]);
const dots=[...html.matchAll(/<button\b[^>]*data-publication-point[^>]*>/g)].map(match=>match[0]);
assert.equal(entries.length,articles.length);
assert.equal(dots.length,articles.length);
for(const article of articles){
  const entry=entries.find(entry=>entry.includes(`id="${article.id}"`));
  const dot=dots.find(dot=>dot.includes(`data-article-id="${article.id}"`));
  assert.ok(entry.includes(`data-categories="${article.categories.join(' ')}"`));
  const labels=entry.match(/<p class="entry-categories"[^>]*>(.*?)<\/p>/)[1];
  for(const category of article.categories)assert.ok(labels.includes(categoryNames[category]));
  assert.ok(dot.includes(`data-primary-category="${article.primaryCategory}"`));
  assert.ok(dot.includes(`data-genre="${categoryNames[article.primaryCategory]}"`));
  assert.ok(dot.includes(`--publication-color:${publicationGenres[article.primaryCategory].color}`));
}
const mutate=fn=>{const data=structuredClone(input);fn(data);return data;};
assert.throws(()=>prepareArticles(mutate(rows=>rows[0].categories=[])),/Invalid categories/);
assert.throws(()=>prepareArticles(mutate(rows=>rows[0].categories=['unknown'])),/Invalid categories/);
assert.throws(()=>prepareArticles(mutate(rows=>rows[0].categories.push(rows[0].categories[0]))),/Invalid categories/);
assert.throws(()=>prepareArticles(mutate(rows=>rows[0].primaryCategory='missing')),/Primary category/);
// Exercise the production filtering listener with the same category data as the DOM.
const state={value:'all',selectedOptions:[{textContent:'すべて'}],addEventListener(type,listener){assert.equal(type,'change');this.change=listener;}};
const rows=articles.map(article=>({dataset:{categories:article.categories.join(' '),title:article.title,month:article.earliestPublishedAt.slice(0,7)},hidden:false}));
const monthKeys=[...new Set(rows.map(row=>row.dataset.month))];
const monthLinks=monthKeys.map(key=>({dataset:{monthLink:key},hidden:false}));
const search={value:'',closest:()=>({hidden:true,dataset:{home:'/'}}),addEventListener(type,listener){assert.equal(type,'input');this.input=listener;}};
const status={textContent:''};
const elements={'theme-select':state,'filter-status':status,'title-search':search};
status.dataset={};
const document={getElementById:id=>elements[id],querySelectorAll:selector=>({'[data-categories]':rows,'[data-month-link]':monthLinks})[selector],querySelector:()=>null};
const window={sessionStorage:{getItem(){throw new Error('blocked');}}};
vm.runInNewContext(fs.readFileSync(new URL('../assets/script.js',import.meta.url),'utf8'),{document,window});
for(const [category,label] of Object.entries(categoryNames)){
  state.value=category;state.selectedOptions[0].textContent=label;state.change();
  rows.forEach((row,index)=>assert.equal(!row.hidden,articles[index].categories.includes(category)));
  assert.equal(rows.filter(row=>!row.hidden).length,articles.filter(article=>article.categories.includes(category)).length);
}
state.value='all';state.selectedOptions[0].textContent='すべて';state.change();
assert.equal(rows.filter(row=>!row.hidden).length,articles.length);
assert.ok(status.textContent.includes(`${articles.length}本`));
// Title search spans every month, combines with the theme, and leaves only months that still have a match.
const oldest=articles.at(-1);
search.value=oldest.title.slice(0,8);search.input();
rows.forEach((row,index)=>assert.equal(!row.hidden,articles[index].title.includes(search.value)));
assert.ok(!rows.at(-1).hidden,'An article from the oldest month is found');
assert.deepEqual(monthLinks.filter(link=>!link.hidden).map(link=>link.dataset.monthLink),monthKeys.filter(key=>rows.some(row=>!row.hidden&&row.dataset.month===key)));
search.value='ＡＩ';search.input();
state.value='society';state.selectedOptions[0].textContent='社会と未来';state.change();
rows.forEach((row,index)=>assert.equal(!row.hidden,articles[index].categories.includes('society')&&articles[index].title.normalize('NFKC').toLowerCase().includes('ai'),'Width and case are ignored'));
search.value='該当のない題名';search.input();
assert.ok(rows.every(row=>row.hidden)&&monthLinks.every(link=>link.hidden));
search.value='';state.value='all';state.selectedOptions[0].textContent='すべて';search.input();
assert.ok(rows.every(row=>!row.hidden)&&monthLinks.every(link=>!link.hidden));
// Pastel fills stay light; their thin colored boundaries provide 3:1 contrast on white.
for(const genre of Object.values(publicationGenres)){
  const luminance=hex=>{
    const rgb=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
    return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  };
  assert.ok(luminance(genre.color)>.35,'Category fills remain visibly pastel');
  assert.ok(1.05/(luminance(genre.outline)+.05)>=3,'Colored point boundaries retain contrast');
  assert.ok(html.includes(`--publication-outline:${genre.outline}`));
}
console.log(`Categories: all ${articles.length} list labels and primary dot colors agree; every category filter and reset, validation errors, and color contrast passed.`);
