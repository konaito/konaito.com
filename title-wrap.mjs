// Where a list or page title may wrap. The result only groups characters; the title text is unchanged.
// Phrases come from title-phrases.json, which tools/social-cards generates with BudouX.

// The narrowest title column holds about this many full-width characters, so no unit may be much longer.
export const unitLimit=11;

const em=text=>[...text.trim()].reduce((width,character)=>width+(/[\u0020-\u024f]/.test(character)?.6:1),0);
const determiner=/^(?:この|その|あの|どの)$/;
const leansBack=/^(?:して|いう|いる|いく|なる|ある|一つ)/;
const endsInSymbol=/[・＝=「『（【-]$/;
const openBrackets=text=>[...text].reduce((depth,character)=>depth+('「『（【'.includes(character)?1:'」』）】'.includes(character)?-1:0),0);

const belongsTogether=(before,after)=>
  determiner.test(before.trim())||leansBack.test(after)||[...after.trim()].length===1||
  endsInSymbol.test(before)||/^[A-Za-z0-9]+$/.test(before.trim())&&/^\p{Script=Han}/u.test(after)||
  openBrackets(before)>0&&em(before+after)<=unitLimit;

// Safe places to cut a unit that no narrow column could hold, from the most natural to the least.
const cuts=[
  /(?<=[」』】、。！？，])(?![」』）】、。！？，〜])|(?=[「『（【]|〜.)|(?=\s*(?:——|──|—))|(?=\s+[-#])|(?<=\S)(?=-[^-]+-$)/g,
  /(?<=[A-Za-z])(?=\p{Script=Katakana}{2})|(?<=\p{Script=Katakana})(?=[0-9])|(?=＝)/gu,
  /(?=\s[A-Z][a-z]+\s[A-Z][a-z]+$)|(?<=^[『「]?[A-ZÀ-Ö][A-Za-zÀ-ÿ]+)(?=\s[A-Z])/g,
  /(?<=\p{Script=Katakana}{4})(?=\p{Script=Hiragana}{4})/gu
];
// A dash-wrapped subtitle is only recognisable in the whole title, not in one phrase.
const subtitle=/(?=\s+[-—]|——|──)|(?<=\S)(?=-[^-]+-$)/g;

function cutAt(text,indexes){
  const edges=[0,...[...new Set(indexes)].filter(index=>index>0&&index<text.length).sort((a,b)=>a-b),text.length];
  return edges.slice(1).map((end,i)=>text.slice(edges[i],end));
}
const matches=(text,pattern)=>[...text.matchAll(pattern)].map(match=>match.index);

export function titleUnits(phrases){
  const title=phrases.join('');
  let end=0;
  let units=cutAt(title,[...phrases.map(phrase=>end+=phrase.length),...matches(title,subtitle)]);
  units=units.reduce((joined,phrase)=>{
    const last=joined.at(-1);
    if(last!==undefined&&belongsTogether(last,phrase))joined[joined.length-1]+=phrase;
    else joined.push(phrase);
    return joined;
  },[]);
  for(const pattern of cuts)units=units.flatMap(unit=>em(unit)>unitLimit?cutAt(unit,matches(unit,pattern)):[unit]);
  return units;
}

// Every title column holds this many full-width characters. A longer unit must be free to wrap inside itself,
// and Latin capitals, m and w are counted as full width because they nearly are.
const keepLimit=12;
const widest=text=>em(text.replace(/[A-Z@%&mw]/g,'全'));
export const titleMarkup=(phrases,escape)=>titleUnits(phrases).map(unit=>
  `<span class="title-unit${widest(unit)<=keepLimit?' title-keep':''}">${escape(unit)}</span>`).join('<wbr>');
