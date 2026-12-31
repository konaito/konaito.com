import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { prepareArticles, categoryNames, jstDate } from './article-model.mjs';
import { readArticleContent } from './content-model.mjs';
import { formatArticleBody } from './article-format.mjs';
import { renderPublicationChart } from './publication-chart.mjs';
import { groupByMonth } from './month-model.mjs';
import { readHeaderImages } from './header-images.mjs';
import { renderCover } from './thumbnail.mjs';
import { titleMarkup } from './title-wrap.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const config=JSON.parse(read('site.config.json'));
if(!/^\d{4}-\d{2}-\d{2}$/.test(config.articlePublicationDate) || Number.isNaN(Date.parse(config.articlePublicationDate))) throw new Error('articlePublicationDate must be the actual on-site publication date.');
const base=new URL(process.env.SITE_URL || config.siteUrl);
if(base.protocol!=='https:' || base.pathname!=='/' || base.search || base.hash || base.username || base.password) throw new Error('SITE_URL must be an HTTPS origin without a path, query, fragment, or credentials.');
base.pathname=base.pathname.replace(/\/?$/,'/');
const siteUrl=base.href;
const absolute=relative=>new URL(relative,siteUrl).href;
const local=relative=>new URL(relative,siteUrl).pathname;
const assetVersion=relative=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets',relative))).digest('hex').slice(0,12);
const assetURL=relative=>`${absolute(relative)}?v=${assetVersion(relative)}`;
const assetPath=relative=>`${local(relative)}?v=${assetVersion(relative)}`;
const articles=prepareArticles(JSON.parse(read('articles.json')));
const byId=new Map(articles.map(a=>[a.id,a]));
const externalOnly=new Set(config.externalOnlyArticles||[]);
if([...externalOnly].some(id=>!byId.has(id)))throw new Error('Unknown external-only article.');
const readableArticles=articles.filter(a=>!externalOnly.has(a.id));
const bodies=readArticleContent(new URL('./',import.meta.url));
const bodyById=new Map(bodies.map(body=>[body.id,body]));
if(bodies.length!==readableArticles.length || bodyById.size!==readableArticles.length || bodies.some(body=>externalOnly.has(body.id))) throw new Error('Full text is required for each enabled reader, and external-only content must not be included.');
for(const a of readableArticles){
  const body=bodyById.get(a.id);
  if(!body || !body.html || !body.textLength || !a.sources.some(source=>source.url===body.sourceUrl)) throw new Error(`Missing verified full text: ${a.id}`);
  // bodySourceUrl keeps an already published body when a higher-priority edition is added later.
  if(body.sourceUrl!==(a.bodySourceUrl||a.sources[0].url)) throw new Error(`Body must use preferred source order note, X, Qiita: ${a.id}`);
}
// Works added after the first import record their own on-site date; the config value covers the initial set.
const onSiteDate=a=>a.sitePublicationDate||config.articlePublicationDate;
for(const a of articles){
  if(onSiteDate(a)<a.earliestPublishedAt) throw new Error(`On-site publication cannot precede the original publication (set sitePublicationDate): ${a.id}`);
}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>x.replaceAll('-','.');
const titlePhrases=JSON.parse(read('title-phrases.json'));
const titleHTML=a=>{
  const entry=titlePhrases[a.id];
  if(!entry || entry.title!==a.title || entry.phrases.join('')!==a.title) throw new Error(`Stale Japanese title phrases: ${a.id}`);
  return titleMarkup(entry.phrases,esc);
};
const cardTitles=JSON.parse(read('social-card-titles.json'));
const covers=new Map();
const coverFor=a=>{
  if(!covers.has(a.id))covers.set(a.id,renderCover(a,titlePhrases[a.id].phrases,cardTitles[a.id]));
  return covers.get(a.id);
};
const articlePath=id=>`articles/${id}/`;
const themePath=category=>`themes/${category}/`;
const articleHref=a=>bodyById.has(a.id)?local(articlePath(a.id)):a.primarySourceUrl;
const themeNames=categoryNames;
const themeKeys=Object.keys(categoryNames);
const organization={'@type':'Organization',name:'合同会社FYBE.jp',url:'https://www.fybe.jp/'};
const person={'@type':'Person','@id':absolute('#author'),name:'内藤剛汰',alternateName:'konaito',url:'https://konaito.github.io/',worksFor:organization,sameAs:['https://github.com/konaito','https://note.com/konaito','https://x.com/konaito_copilot','https://qiita.com/konaito']};
const website={'@type':'WebSite','@id':absolute('#website'),url:siteUrl,name:'konaito',alternateName:'konaito — 文章と記録',inLanguage:'ja',publisher:{'@id':person['@id']}};
const headerImages=readHeaderImages();
const dist=path.join(root,'dist');
// Qiita draws the title into its social picture, so those are treated like drawn covers.
const titled=image=>image.platform==='Qiita';
// List images sit next to their own heading and stay silent; article pages read out words the title does not have.
const imageTag=(image,sizes,{eager=false,large=false,alt=''}={})=>{
  const set=[image.small,image.large].map(size=>`${assetPath(`headers/${size.file}`)} ${size.width}w`).join(', ');
  const fallback=large?image.large:image.small;
  return `<img${titled(image)?' data-titled':''} src="${assetPath(`headers/${fallback.file}`)}" srcset="${set}" sizes="${sizes}" width="${fallback.width}" height="${fallback.height}" alt="${esc(alt)}" loading="${eager?'eager':'lazy'}" decoding="async">`;
};
// The text title sits next to every list picture, so the frame stays out of the tab order and silent.
const thumbLink=(a,sizes,options)=>{
  const image=headerImages.get(a.id);
  return `<a class="entry-thumb${image?'':' entry-tile'}"${image?'':` data-tile="${esc(a.primaryCategory)}"`} href="${esc(articleHref(a))}" tabindex="-1" aria-hidden="true">${image?imageTag(image,sizes,options):coverFor(a)}</a>`;
};
const renderEntry=(a,{heading='h3',number=null,lead=false,eager=false}={})=>{
  const sourceLinks=a.sources.map(source=>`<a class="source-link" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer"${source.publishedAtVerified?` title="公開日：${esc(date(source.publishedAt))}（日本時間）"`:''} aria-label="${esc(a.title)}を${esc(source.label||source.platform)}で読む">${esc(source.label||source.platform)}</a>`).join('<span class="source-divider" aria-hidden="true">/</span>');
  // Keep in step with the frame widths in assets/style.css; heading h4 is a month section, h3 with a number is the latest month.
  const sizes=lead?`(max-width: 759px) calc(100vw - 36px), ${heading==='h4'?'390px':'610px'}`:number?'(max-width: 599px) calc(100vw - 36px), (max-width: 959px) 46vw, 355px':'(max-width: 599px) calc(100vw - 36px), 280px';
  const thumb=thumbLink(a,sizes,{large:lead,eager});
  const prefix=number?`<span class="entry-number" aria-hidden="true">${String(number).padStart(2,'0')}</span>`:'';
  return `<article class="article-entry${lead?' entry-lead':''}" id="${esc(a.id)}" data-categories="${esc(a.categories.join(' '))}" data-title="${esc(a.title)}" data-month="${a.earliestPublishedAt.slice(0,7)}">${thumb}<div class="entry-content"><time datetime="${esc(a.earliestPublishedAt)}" title="最初の公開日（日本時間）">${esc(date(a.earliestPublishedAt))}</time><${heading} class="entry-title balanced-title">${prefix}<a href="${esc(articleHref(a))}">${titleHTML(a)}</a></${heading}><p class="entry-summary">${esc(a.summary)}</p><p class="entry-categories" aria-label="カテゴリ">${[a.primaryCategory,...a.categories.filter(category=>category!==a.primaryCategory)].map(category=>esc(categoryNames[category])).join('<span aria-hidden="true"> / </span>')}</p><div class="source-links" aria-label="掲載元"><span class="source-caption">掲載元${a.sources.length>1?`（${a.sources.length}）`:''}</span>${sourceLinks}</div></div></article>`;
};
const themeCount=category=>articles.filter(a=>a.categories.includes(category)).length;
const renderThemeNav=(current=null)=>`<nav class="theme-links" aria-label="テーマ別アーカイブ">${themeKeys.map(category=>`<a href="${esc(local(themePath(category)))}"${current===category?' aria-current="page"':''}>${esc(themeNames[category])}（${themeCount(category)}）</a>`).join('')}</nav>`;
const editionHeader=(heading,meta)=>`<header class="edition-header"><div class="dateline">${heading}<p class="edition-meta">${meta}</p></div><picture><source media="(max-width:599px)" srcset="${assetPath('bonkei-narrow.svg')}" width="340" height="140"><img class="skyline" src="${assetPath('bonkei.svg')}" width="680" height="140" alt=""></picture></header>`;
const sectionTag=month=>`data-month-section="${month.key}"`;
const months=groupByMonth(articles);
const [latest,...older]=months;
const monthId=month=>`m-${month.key}`;
const metaFor=month=>`<span>${month.articles.length}本</span><span>最新 ${month.month}/${Number(month.articles[0].earliestPublishedAt.slice(8))}</span>`;
const renderLatest=month=>`<section class="latest" id="${monthId(month)}" ${sectionTag(month)} data-role="latest-month" aria-labelledby="latest-heading">
${editionHeader(`<h2 id="latest-heading">${month.label}</h2>`,metaFor(month))}
<div class="latest-list">${month.articles.map((a,i)=>renderEntry(a,{number:i+1,lead:i===0,eager:i===0})).join('\n')}</div>
</section>`;
const renderMonth=month=>`<section class="month-section" id="${monthId(month)}" ${sectionTag(month)} aria-labelledby="${monthId(month)}-heading">
<header class="month-head"><span class="month-mark" aria-hidden="true">${String(month.month).padStart(2,'0')}</span><div><h3 id="${monthId(month)}-heading">${month.label}</h3><p class="edition-meta">${metaFor(month)}</p></div></header>
${month.articles.map((a,i)=>renderEntry(a,{heading:'h4',lead:i===0})).join('\n')}
</section>`;
const maxMonthCount=Math.max(...months.map(month=>month.articles.length));
const monthNav=`<details class="contents" open><summary>月で選ぶ</summary><nav aria-label="月で選ぶ"><ol class="month-list">${months.map(month=>`<li data-month-link="${month.key}"><a href="#${monthId(month)}"><span class="month-name">${month.label}</span><meter min="0" max="${maxMonthCount}" value="${month.articles.length}" aria-hidden="true"></meter><span class="month-count">${month.articles.length}<span class="visually-hidden">本</span></span></a></li>`).join('')}</ol></nav></details>`;
const template=read('template.html');
const analyticsLoader=`<script>
  if(location.hostname==='konaito.com'){
    const tag=document.createElement('script');
    tag.src='https://analytics.fybe.jp/analytics.js';
    tag.dataset.include='/ /articles/* /themes/*';
    tag.async=true;
    document.head.append(tag);
  }
  </script>`;
function render({title,description,relative='',content,graph=[],notFound=false,imageId='index',imageAlt='konaito — 文章と記録',ogType='website',articleMeta=''}){
  const canonical=absolute(relative);
  const imagePath=`og/${imageId}.png`;
  const imageExists=fs.existsSync(path.join(root,'assets',imagePath));
  if(!imageExists&&!notFound)throw new Error(`Missing social card: ${imagePath}`);
  const socialImage=imageExists?`<meta property="og:image" content="${assetURL(imagePath)}">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta property="og:image:alt" content="${esc(imageAlt)}">\n  <meta name="twitter:image" content="${assetURL(imagePath)}">\n  <meta name="twitter:image:alt" content="${esc(imageAlt)}">`:'';
  const feedLink=config.indexable?`<link rel="alternate" type="application/atom+xml" title="konaito — 文章と記録" href="${esc(absolute('feed.xml'))}">`:'';
  const values={SOCIAL_IMAGE:socialImage,TWITTER_CARD:imageExists?'summary_large_image':'summary',PAGE_TITLE:esc(title),DESCRIPTION:esc(description),ROBOTS:notFound||!config.indexable?'noindex,follow':'index,follow,max-image-preview:large',CANONICAL_URL:esc(canonical),CANONICAL_TAG:notFound?'':`<link rel="canonical" href="${esc(canonical)}">`,FEED_LINK:feedLink,OG_TYPE:esc(ogType),ARTICLE_META:articleMeta,STYLE_URL:esc(assetPath('style.css')),HOME_PATH:esc(local('')),PAGE_KIND:relative?(relative.startsWith('articles/')?'article':relative.startsWith('themes/')?'theme':'not-found'):'home',MAIN_CONTENT:content,ANALYTICS:notFound?'':analyticsLoader,PAGE_SCRIPT:`<script src="${assetPath('script.js')}" defer></script>`,STRUCTURED_DATA:graph.length?`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')}</script>`:''};
  // One pass prevents article text from being interpreted as template syntax.
  return template.replace(/{{([A-Z_]+)}}/g,(_,key)=>{if(!(key in values))throw new Error(`Unknown template token ${key}`);return values[key];});
}
const title='konaito（内藤剛汰）| AI・仕事・暮らしの文章と技術の記録';
const description=`内藤剛汰（konaito）がnote・X・Qiitaに掲載した全${articles.length}本の文章を全文収録。AIと仕事・人間と暮らし・社会と未来・技術を試すの4テーマ別に、初回公開日と各掲載元をまとめて読めます。`;
const homeContent=read('template-index.html').replace('<!--LATEST_MONTH-->',renderLatest(latest)).replace('<!--PUBLICATION_CHART-->',renderPublicationChart(articles)).replace('<!--MONTH_NAV-->',monthNav).replace('<!--THEME_LINKS-->',renderThemeNav()).replace('<!--OLDER_MONTHS-->',older.map(renderMonth).join('\n')).replace('{{OLDER_COUNT}}',String(older.reduce((n,month)=>n+month.articles.length,0))).replaceAll('{{HOME_PATH}}',esc(local('')));
const homeGraph=[person,website,{'@type':'CollectionPage','@id':absolute('#page'),url:siteUrl,name:title,description,inLanguage:'ja',isPartOf:{'@id':website['@id']},about:{'@id':person['@id']},mainEntity:{'@type':'ItemList',numberOfItems:articles.length,itemListElement:articles.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:bodyById.has(a.id)?absolute(articlePath(a.id)):a.primarySourceUrl}))}}];
const pages=[{relative:'',html:render({title,description,content:homeContent,graph:homeGraph})}];
for(const category of themeKeys){
  const themeArticles=articles.filter(a=>a.categories.includes(category));
  const relative=themePath(category);
  const label=themeNames[category];
  const pageTitle=`${label}の記事一覧 | konaito（内藤剛汰）`;
  const themeDescription=`内藤剛汰（konaito）による「${label}」テーマの記事一覧（全${themeArticles.length}本）。note・X・Qiita掲載の文章を、初回公開日・編集要約・各掲載元とともにまとめています。`;
  const content=`<nav class="breadcrumbs" aria-label="パンくず"><a href="${local('')}">記事一覧</a><span aria-hidden="true"> / </span><span>${esc(label)}</span></nav>
<section class="theme-archive" aria-labelledby="theme-heading"><h1 class="page-title" id="theme-heading">${esc(label)}の記事一覧（${themeArticles.length}本）</h1>
${renderThemeNav(category)}
${groupByMonth(themeArticles).map(month=>`<section class="day" ${sectionTag(month)} aria-labelledby="${monthId(month)}-heading"><h2 class="day-title" id="${monthId(month)}-heading">${month.label}</h2>${month.articles.map(a=>renderEntry(a)).join('\n')}</section>`).join('\n')}</section>
<p class="back-link"><a href="${local('')}">すべての記事一覧に戻る</a><a href="#top">先頭へ戻る</a></p>`;
  const graph=[person,website,{'@type':'CollectionPage','@id':absolute(relative)+'#page',url:absolute(relative),name:pageTitle,description:themeDescription,inLanguage:'ja',isPartOf:{'@id':website['@id']},about:{'@id':person['@id']},breadcrumb:{'@id':absolute(relative)+'#breadcrumb'},mainEntity:{'@type':'ItemList',numberOfItems:themeArticles.length,itemListElement:themeArticles.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:bodyById.has(a.id)?absolute(articlePath(a.id)):a.primarySourceUrl}))}},{'@type':'BreadcrumbList','@id':absolute(relative)+'#breadcrumb',itemListElement:[{'@type':'ListItem',position:1,name:'記事一覧',item:siteUrl},{'@type':'ListItem',position:2,name:label,item:absolute(relative)}]}];
  pages.push({relative,html:render({title:pageTitle,description:themeDescription,relative,content,graph,imageId:'index',imageAlt:`${label} | konaito — 文章と記録`})});
}
const primaryGroups=new Map(themeKeys.map(category=>[category,readableArticles.filter(a=>a.primaryCategory===category)]));
for(let idx=0;idx<readableArticles.length;idx++){
  const a=readableArticles[idx];
  const body=bodyById.get(a.id);
  const relative=articlePath(a.id);
  const pageTitle=`${a.title} | konaito`;
  const description=a.summary;
  const sourceList=a.sources.map(s=>`<li><a href="${esc(s.url)}">${esc(s.label||s.platform)}の掲載版</a><span>公開：<time datetime="${esc(s.publishedTimestamp)}">${date(s.publishedAt)}</time>（日本時間）</span></li>`).join('');
  // Circularly select the next 3 articles in the same primary category so every article receives balanced internal links.
  const group=primaryGroups.get(a.primaryCategory)||[];
  const pos=group.findIndex(other=>other.id===a.id);
  const relatedArticles=[];
  for(let offset=1;offset<group.length && relatedArticles.length<3;offset++){
    relatedArticles.push(group[(pos+offset)%group.length]);
  }
  const related=relatedArticles.map(target=>`<li>${thumbLink(target,'(max-width: 599px) calc(100vw - 36px), 240px')}<div><a class="balanced-title" href="${esc(local(articlePath(target.id)))}">${titleHTML(target)}</a><p>${esc(target.summary)}</p></div></li>`).join('');
  const newerArticle=idx>0?readableArticles[idx-1]:null;
  const olderArticle=idx<readableArticles.length-1?readableArticles[idx+1]:null;
  const pagerItems=[
    newerArticle?`<a class="pager-link pager-newer" href="${esc(local(articlePath(newerArticle.id)))}"><span>新しい記事</span>${esc(newerArticle.title)}</a>`:'',
    olderArticle?`<a class="pager-link pager-older" href="${esc(local(articlePath(olderArticle.id)))}"><span>前の記事</span>${esc(olderArticle.title)}</a>`:''
  ].filter(Boolean).join('');
  const pager=pagerItems?`<nav class="article-pager" aria-label="前後の記事">${pagerItems}</nav>`:'';
  const headerImage=headerImages.get(a.id);
  const figure=headerImage?`<div class="header-image">${imageTag(headerImage,titled(headerImage)?'(max-width: 335px) calc(100vw - 36px), 300px':'(max-width: 759px) 100vw, 740px',{eager:true,large:true,alt:headerImage.alt})}</div>`:`<div class="header-cover entry-tile" data-tile="${esc(a.primaryCategory)}" aria-hidden="true">${coverFor(a)}</div>`;
  const toc=body.toc?.length?`<details class="table-of-contents"><summary>目次</summary><ol>${body.toc.filter(h=>h.level<=3).map(h=>`<li class="toc-level-${h.level}"><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join('')}</ol></details>`:'';
  const source=body.sourceUrl;
  const revisedDate=a.siteModifiedTimestamp?jstDate(a.siteModifiedTimestamp):null;
  const preferredPlatform=a.sources.find(s=>s.url===source).platform;
  const themeLinksHtml=[a.primaryCategory,...a.categories.filter(category=>category!==a.primaryCategory)].map(category=>`<a href="${esc(local(themePath(category)))}">${esc(themeNames[category])}</a>`).join('<span aria-hidden="true"> / </span>');
  const content=`<nav class="breadcrumbs" aria-label="パンくず"><a href="${local('')}">記事一覧</a><span aria-hidden="true"> / </span><a href="${esc(local(themePath(a.primaryCategory)))}">${esc(themeNames[a.primaryCategory])}</a></nav>
<article class="reading-page"><header class="article-header"><p class="eyebrow">${themeLinksHtml}</p><h1 class="balanced-title">${titleHTML(a)}</h1><p class="publication"><a href="https://konaito.github.io/" rel="author">konaito</a><span aria-hidden="true"> · </span>初出 <time datetime="${a.earliestPublishedAt}">${date(a.earliestPublishedAt)}</time>${revisedDate?`<span aria-hidden="true"> · </span>更新 <time datetime="${esc(a.siteModifiedTimestamp)}">${date(revisedDate)}</time>`:''}</p><p class="source-edition"><a href="${esc(source)}">${preferredPlatform}掲載版</a>${revisedDate?'をもとに改訂':'の本文を収録'}</p></header>
<div class="reading-layout">${toc?`<aside class="toc-rail">${toc}</aside>`:''}<div class="reading-main">${figure}<div class="article-body">${formatArticleBody(body)}</div></div></div>
<div class="reading-end">
<section class="article-provenance" aria-labelledby="sources"><h2 id="sources">掲載元</h2><ul class="publication-sources">${sourceList}</ul><p class="summary-note">初出・各掲載版の日付は日本時間です。このサイトへの本文掲載：<time datetime="${esc(onSiteDate(a))}">${date(onSiteDate(a))}</time>。${revisedDate?'本文は掲載元をもとに著者の方針で改訂したものです。':'本文は取得時点の掲載版です。'}原文の段落・見出しをもとに表示し、外部プレーヤーなどの埋め込みは掲載元へのリンクで案内しています。</p></section>
<section class="related-section" aria-labelledby="related"><h2 id="related">あわせて読む</h2><ul class="related-reading">${related}</ul></section>${pager}<p class="back-link"><a href="${local('')}#${a.id}">記事一覧に戻る</a><a href="#top">先頭へ戻る</a></p></div></article>`;
  const articleMeta=[
    `<meta property="article:published_time" content="${esc(onSiteDate(a))}">`,
    a.siteModifiedTimestamp?`<meta property="article:modified_time" content="${esc(a.siteModifiedTimestamp)}">`:'',
    `<meta property="article:section" content="${esc(themeNames[a.primaryCategory])}">`
  ].filter(Boolean).join('\n  ');
  const graph=[person,website,{'@type':'WebPage','@id':absolute(relative)+'#page',url:absolute(relative),name:pageTitle,description,inLanguage:'ja',isPartOf:{'@id':website['@id']},mainEntity:{'@id':absolute(relative)+'#article'},breadcrumb:{'@id':absolute(relative)+'#breadcrumb'}},{'@type':'Article','@id':absolute(relative)+'#article',url:absolute(relative),headline:a.title,description,inLanguage:'ja',articleSection:themeNames[a.primaryCategory],keywords:a.categories.map(c=>themeNames[c]),wordCount:body.textLength,mainEntityOfPage:{'@id':absolute(relative)+'#page'},author:{'@id':person['@id']},publisher:{'@id':person['@id']},datePublished:onSiteDate(a),...(a.siteModifiedTimestamp?{dateModified:a.siteModifiedTimestamp}:{}),isBasedOn:source,citation:a.sources.map(s=>s.url),...(fs.existsSync(path.join(root,'assets',`og/${a.id}.png`))?{image:[assetURL(`og/${a.id}.png`)]}:{})},{'@type':'BreadcrumbList','@id':absolute(relative)+'#breadcrumb',itemListElement:[{'@type':'ListItem',position:1,name:'記事一覧',item:siteUrl},{'@type':'ListItem',position:2,name:themeNames[a.primaryCategory],item:absolute(themePath(a.primaryCategory))},{'@type':'ListItem',position:3,name:a.title,item:absolute(relative)}]}];
  pages.push({relative,html:render({title:pageTitle,description,relative,content,graph,imageId:a.id,imageAlt:a.title,ogType:'article',articleMeta})});
}
fs.rmSync(dist,{recursive:true,force:true});
fs.mkdirSync(dist,{recursive:true});
if(fs.existsSync(path.join(root,'assets','og')))fs.cpSync(path.join(root,'assets','og'),path.join(dist,'og'),{recursive:true});
if(fs.existsSync(path.join(root,'assets','media')))fs.cpSync(path.join(root,'assets','media'),path.join(dist,'media'),{recursive:true});
for(const name of ['style.css','script.js','bonkei.svg','bonkei-narrow.svg'])fs.copyFileSync(path.join(root,'assets',name),path.join(dist,name));
fs.mkdirSync(path.join(dist,'headers'));
for(const image of headerImages.values())for(const size of [image.small,image.large])fs.copyFileSync(path.join(root,'assets/headers',size.file),path.join(dist,'headers',size.file));
fs.cpSync(path.join(root,'assets/fonts'),path.join(dist,'fonts'),{recursive:true});
for(const page of pages){const target=path.join(dist,page.relative,'index.html');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,page.html);}
fs.writeFileSync(path.join(dist,'.nojekyll'),'');
fs.writeFileSync(path.join(dist,'404.html'),render({title:'ページが見つかりません | konaito',description:'指定されたページは見つかりませんでした。記事一覧から文章を探せます。',relative:'404.html',notFound:true,content:`<section class="reading-page"><h1 class="page-title">ページが見つかりません</h1><p>URLが変わったか、存在しないページです。</p><p class="back-link"><a href="${local('')}">記事一覧へ戻る</a></p></section>`}));
// Allow crawling even in noindex mode so crawlers can read the robots meta tag.
fs.writeFileSync(path.join(dist,'robots.txt'),`User-agent: *\nAllow: /\n${config.indexable?`\nSitemap: ${absolute('sitemap.xml')}\n`:''}`);
fs.writeFileSync(path.join(dist,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${config.indexable?pages.map(p=>`  <url><loc>${esc(absolute(p.relative))}</loc></url>`).join('\n'):''}\n</urlset>\n`);
if(config.indexable){
  const siteUpdated=readableArticles.map(a=>a.siteModifiedTimestamp||`${onSiteDate(a)}T00:00:00+09:00`).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||`${config.articlePublicationDate}T00:00:00+09:00`;
  const feedEntries=readableArticles.map(a=>{
    const url=absolute(articlePath(a.id));
    const published=`${onSiteDate(a)}T00:00:00+09:00`;
    const updated=a.siteModifiedTimestamp||published;
    const categoriesXml=a.categories.map(c=>`    <category term="${esc(c)}" label="${esc(themeNames[c])}"/>`).join('\n');
    return `  <entry>\n    <id>${esc(url)}</id>\n    <title>${esc(a.title)}</title>\n    <link href="${esc(url)}" rel="alternate" type="text/html"/>\n    <published>${esc(published)}</published>\n    <updated>${esc(updated)}</updated>\n    <summary>${esc(a.summary)}</summary>\n${categoriesXml}\n  </entry>`;
  }).join('\n');
  fs.writeFileSync(path.join(dist,'feed.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">\n  <id>${esc(siteUrl)}</id>\n  <title>${esc(title)}</title>\n  <subtitle>${esc(description)}</subtitle>\n  <link href="${esc(absolute('feed.xml'))}" rel="self" type="application/atom+xml"/>\n  <link href="${esc(siteUrl)}" rel="alternate" type="text/html"/>\n  <updated>${esc(siteUpdated)}</updated>\n  <author><name>内藤剛汰（konaito）</name><uri>https://konaito.github.io/</uri></author>\n${feedEntries}\n</feed>\n`);
}
console.log(`Built ${articles.length} articles, ${readableArticles.length} full article pages, ${themeKeys.length} theme pages, and ${config.indexable?pages.length:0} indexable pages.`);
