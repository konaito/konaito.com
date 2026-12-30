// Covers for works without a header picture, drawn as inline SVG so one layout scales to every frame.
import {categoryNames} from './article-model.mjs';

export const cover={width:382,height:200,padding:24,minSize:19,maxLines:4};
const measure=cover.width-2*cover.padding;
const maxSizes=[44,42,28.5,22];
const lineHeight=1.3;
// Lines this close to the edge are pinned to the measure with textLength, so a wider device font cannot spill.
const pinFrom=measure*.8;

const esc=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

// Advance widths in em of the default bold gothic. Pinned lines absorb what other fonts add.
const advances=[[/ /,.2],[/[ijlI.,:;'|]/,.26],[/[!frt()[\]-]/,.4],[/[mM]/,.89],[/w/,.83],[/W/,.98],[/[EFJLTZ]/,.6],[/[A-Z]/,.72],[/[0-9]/,.66],[/[\u0021-\u024f]/,.61],[/[—─]/,.9]];
export function textWidth(text){
  let width=0;
  for(const character of text)width+=advances.find(([pattern])=>pattern.test(character))?.[1]??1;
  return width;
}

const afterPunctuation=/[、。！？!?」』）〜：]$/;
const beforePunctuation=/^\s*(?:——|──|—|〜|（|#)/;
const forbiddenStart=/^[、。，．！？!?」』）】・ーぁぃぅぇぉっゃゅょァィゥェォッャュョ々]/;
const forbiddenEnd=/[「『（【]$/;

// Break ranks: 0 hand-picked or punctuation, 1 phrase, 2 word space, 4 nakaguro or equals, 8 anywhere.
function breakPoints(title,phrases,preferred){
  const points=new Map();
  const add=(index,rank)=>{if(index>0&&index<title.length&&!(points.get(index)<=rank))points.set(index,rank);};
  let offset=0;
  for(const phrase of phrases){
    offset+=phrase.length;
    add(offset,afterPunctuation.test(title.slice(0,offset))||beforePunctuation.test(title.slice(offset))?0:1);
  }
  let search=0;
  for(const line of (preferred||'').split(/\n|<br\s*\/?>/i).map(part=>part.trim()).filter(Boolean)){
    const found=title.indexOf(line,search);
    if(found<0)continue;
    search=found+line.length;
    add(found,0);add(search,0);
  }
  for(const match of title.matchAll(/[、。！？]|(?=〜|——)/g)){
    const index=match.index+match[0].length;
    if(!forbiddenStart.test(title.slice(index)))add(index,1);
  }
  for(const match of title.matchAll(/ +/g))add(match.index,2);
  for(const match of title.matchAll(/[・＝=]/g))add(match.index+1,4);
  return points;
}

// A stretch that no line can hold may also break between any two characters that Japanese typesetting allows.
function addForcedBreaks(title,points){
  const edges=[0,...[...points.keys()].sort((a,b)=>a-b),title.length];
  for(let i=1;i<edges.length;i++){
    if(textWidth(title.slice(edges[i-1],edges[i]).trim())*cover.minSize<=measure)continue;
    for(let index=edges[i-1]+1;index<edges[i];index++){
      const before=title.slice(0,index),rest=title.slice(index);
      const head=before.match(/[A-Za-z0-9]*$/)[0],tail=rest.match(/^[A-Za-z0-9]*/)[0];
      // A word stays whole unless no line could ever hold it.
      if(forbiddenStart.test(rest)||forbiddenEnd.test(before)||head&&tail&&textWidth(head+tail)*cover.minSize<=measure)continue;
      points.set(index,8);
    }
  }
  return points;
}

const breakCost={0:0,1:10,2:24,4:60,8:200};
const openBrackets=text=>[...text].reduce((depth,character)=>depth+('「『（【'.includes(character)?1:'」』）】'.includes(character)?-1:0),0);
// A line that runs on past the end of a sentence reads as broken in the wrong place.
const runsOn=line=>/[。？！?!](?![」』）】]*$)/.test(line);
// These carry the word before them and do not open a line well.
const leansBack=/^(?:して|いう|いる|いく|なる|ある|一つ)/;

const subtitleDash=/——|──|—|〜|-(?=[^-]+-$)/;
const nameWord=/[A-ZÀ-Ö][A-Za-zÀ-ÿ]*$/;

// How much a break cuts through something that belongs together. Zero means it does not.
function breakFlaw(title,index){
  const before=title.slice(0,index).trimEnd(),after=title.slice(index).trimStart();
  // An English name is best kept whole; if it has to break, right after its first word.
  if(/^\s|\s$/.test(title.slice(index-1,index+1))&&nameWord.test(before)&&/^[A-ZÀ-Ö]/.test(after))
    return /[A-Za-zÀ-ÿ]\s+[A-ZÀ-Ö][A-Za-zÀ-ÿ]*$/.test(before)?2:1;
  // A negated verb before a noun modifies it.
  if(/(?:ない|なかった)$/.test(before)&&/^[\p{Script=Han}\p{Script=Katakana}A-Z]/u.test(after))return 2;
  return 0;
}

// A subtitle starts or ends a line; running into one hides where the title turns.
function lineFlaws(title,lines){
  const dash=title.match(subtitleDash)?.[0];
  let search=0,flaws=0;
  for(const [i,line] of lines.entries()){
    const start=title.indexOf(line.replace(/…$/,''),search);
    search=start+line.length;
    if(i&&start>0)flaws+=breakFlaw(title,start);
    if(runsOn(line))flaws+=1;
    const at=dash?line.indexOf(dash):-1;
    if(at>0&&start+at===title.indexOf(dash)&&line.slice(at+dash.length).trim())flaws+=2;
  }
  return flaws;
}

// The most even split into exactly `count` lines, preferring the better break ranks.
function split(title,points,count){
  const edges=[0,...[...points.keys()].sort((a,b)=>a-b),title.length];
  const target=textWidth(title)/count;
  const memo=new Map();
  const solve=(start,left)=>{
    const key=`${start}:${left}`;
    if(memo.has(key))return memo.get(key);
    let best=null;
    for(let end=start+1;end<edges.length;end++){
      const line=title.slice(edges[start],edges[end]).trim();
      const width=textWidth(line);
      if(width*cover.minSize>measure)break;
      const last=end===edges.length-1;
      if(!line||(left===1)!==last)continue;
      const rest=last?{cost:0,lines:[]}:solve(end,left-1);
      if(!rest)continue;
      const broken=last?0:breakCost[points.get(edges[end])]+(openBrackets(title.slice(0,edges[end]))>0?60:0)+(leansBack.test(title.slice(edges[end]))?40:0);
      const flawed=1000*lineFlaws(title,[line])+(last?0:1000*breakFlaw(title,edges[end]));
      const cost=rest.cost+(width-target)**2+broken+flawed+(runsOn(line)?30:0)+(/、(?!$)/.test(line)?8:0);
      if(!best||cost<best.cost)best={cost,lines:[line,...rest.lines]};
    }
    memo.set(key,best);
    return best;
  };
  return solve(0,count)?.lines??null;
}

const sizeFor=lines=>Math.floor(Math.min(maxSizes[lines.length-1],measure/Math.max(...lines.map(textWidth)))*10)/10;

// Fewer lines win unless another line makes the type clearly larger.
function fit(title,points){
  let chosen=null;
  for(let count=1;count<=cover.maxLines;count++){
    const lines=split(title,points,count);
    if(!lines)continue;
    const size=sizeFor(lines);
    const flaws=lineFlaws(title,lines);
    if(!chosen||flaws<chosen.flaws||flaws===chosen.flaws&&size>chosen.size*1.12)chosen={lines,size,flaws};
  }
  return chosen;
}

// The breaks picked for the social card are kept unless they would shrink the type noticeably.
function handSet(preferred,title){
  const lines=(preferred||'').split(/\n|<br\s*\/?>/i).map(part=>part.trim()).filter(Boolean);
  if(lines.length<2||lines.length>cover.maxLines||lines.join('').replace(/\s/g,'')!==title.replace(/\s/g,''))return null;
  const size=sizeFor(lines);
  return size>=cover.minSize?{lines,size}:null;
}

export function layoutTitle(title,phrases=[title],preferred=''){
  const points=addForcedBreaks(title,breakPoints(title,phrases,preferred));
  const automatic=fit(title,points);
  const hand=handSet(preferred,title);
  const handFlaws=hand?lineFlaws(title,hand.lines):0;
  const keepHand=hand&&(!automatic||handFlaws<automatic.flaws||handFlaws===automatic.flaws&&hand.size>=automatic.size*.85);
  const full=keepHand?hand:automatic;
  if(full)return {lines:full.lines,size:full.size,truncated:false};
  // A subtitle is dropped whole before anything is cut in the middle of a list or sentence.
  const subtitles=[...title.matchAll(/——|──|—|〜/g)].map(match=>match.index).slice(0,1);
  const cuts=[...subtitles,...[...points].sort(([a,rankA],[b,rankB])=>rankA-rankB||b-a).map(([index])=>index)];
  for(const index of cuts){
    const kept=title.slice(0,index).replace(/[\s、。〜—─:：-]+$/,'');
    if(textWidth(kept)*cover.minSize<measure/2)continue;
    const shortened=`${kept}…`;
    const result=fit(shortened,new Map([...points].filter(([point])=>point<kept.length)));
    if(result)return {lines:result.lines,size:result.size,truncated:true};
  }
  throw new Error(`Title cannot be set on a cover: ${title}`);
}

export function renderCover(article,phrases,preferred){
  const {lines,size}=layoutTitle(article.title,phrases,preferred);
  const step=size*lineHeight;
  const first=104-step*lines.length/2+step/2+size*.36;
  const number=value=>Number(value.toFixed(1));
  const title=lines.map((line,index)=>{
    const estimate=textWidth(line)*size;
    const pin=estimate>pinFrom?` textLength="${number(Math.min(estimate,measure))}" lengthAdjust="spacingAndGlyphs"`:'';
    return `<text class="cover-title" x="${cover.padding}" y="${number(first+step*index)}" font-size="${size}"${pin}>${esc(line)}</text>`;
  }).join('');
  return `<svg class="cover" viewBox="0 0 ${cover.width} ${cover.height}" focusable="false"><rect class="cover-ground" width="100%" height="100%"/><rect class="cover-mark" x="24" y="21" width="10" height="10"/><text class="cover-theme" x="41" y="31.5">${esc(categoryNames[article.primaryCategory])}</text>${title}<path class="cover-rule" d="M24 168h334v3H24z"/><path class="cover-signal" d="M24 168h36v3H24z"/><text class="cover-brand" x="358" y="189" text-anchor="end">konaito</text></svg>`;
}
