import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareArticles} from '../article-model.mjs';
import {groupByMonth} from '../month-model.mjs';

const entry=(id,timestamp,sitePublicationDate)=>({id,title:id,summary:id,primaryCategory:'work',categories:['work'],sitePublicationDate,sources:[{platform:'note',url:`https://note.com/konaito/n/${id}`,publishedAt:new Date(Date.parse(timestamp)+9*3600e3).toISOString().slice(0,10),publishedAtVerified:true,publishedTimestamp:timestamp}]});
const keys=articles=>groupByMonth(prepareArticles(articles)).map(month=>month.key);

// A new year without posts keeps the last month that has one; empty months are never listed.
const gap=[entry('a','2030-09-01T00:00:00+09:00','2031-03-01'),entry('b','2030-12-31T23:59:00+09:00','2031-03-01')];
assert.deepEqual(keys(gap),['2030-12','2030-09']);
// The first post of the new year takes over, with the month boundary in Japan time.
assert.deepEqual(keys([...gap,entry('c','2030-12-31T15:00:00Z')]),['2031-01','2030-12','2030-09']);
// The on-site publication date never decides the month.
assert.deepEqual(keys([entry('d','2030-05-02T00:00:00+09:00','2030-06-30'),entry('e','2030-06-01T00:00:00+09:00','2030-06-01')]),['2030-06','2030-05']);
assert.equal(groupByMonth(prepareArticles(gap))[0].label,'2030年12月');
assert.deepEqual(groupByMonth([]),[]);

const articles=prepareArticles(JSON.parse(fs.readFileSync(new URL('../articles.json',import.meta.url),'utf8')));
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const newest=articles.map(a=>a.earliestPublishedAt.slice(0,7)).sort().at(-1);
const latest=html.match(/<section class="latest"[\s\S]*?<\/section>/)[0];
assert.ok(latest.includes(`data-month-section="${newest}"`),'The newest month with a post leads the home page');
const ids=[...latest.matchAll(/<article [^>]*\sid="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(ids,articles.filter(a=>a.earliestPublishedAt.startsWith(newest)).map(a=>a.id));
assert.ok(html.indexOf(latest)<html.indexOf('class="reading-guide"')&&html.indexOf('class="reading-guide"')<html.indexOf('class="month-section"'),'The reading guide sits below the newest month');
const links=[...html.matchAll(/data-month-link="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(links,[...new Set(articles.map(a=>a.earliestPublishedAt.slice(0,7)))].sort().reverse(),'Only months with posts can be chosen');
console.log(`Months: ${newest} leads with ${ids.length} articles; ${links.length} months with posts are selectable.`);
