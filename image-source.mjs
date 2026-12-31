// Finds the picture for one article: the header picture, then the social (OGP) picture of the original page.
// The network is reached only through `get`, which the import script supplies.
const headerPlatforms=['note','X'];
const pagePlatforms=['note','Qiita','X'];
const refusals=[401,403,429,451];

const entities={amp:'&',quot:'"',lt:'<',gt:'>','#39':"'",'#x27':"'"};
export function ogImageURL(html){
  const tag=(html.match(/<meta\b[^>]*>/gi)||[]).find(meta=>/\sproperty=["']og:image["']/i.test(meta));
  const content=tag?.match(/\scontent=["']([^"']+)["']/i)?.[1];
  return content?content.replace(/&(amp|quot|lt|gt|#39|#x27);/g,(_,name)=>entities[name]):null;
}

const headerLookup={
  note:{
    url:source=>`https://note.com/api/v3/notes/${source.url.match(/\/n\/(\w+)/)[1]}`,
    // A gallery picture is left to the social-picture step.
    pick:({data})=>data.stock_photo?null:data.eyecatch
  },
  X:{
    url:source=>`https://api.fxtwitter.com/status/${source.url.match(/status\/(\d+)/)[1]}`,
    pick:({tweet})=>tweet?.article?.cover_media?.media_info?.original_img_url
  }
};

// `excluded` is the record of withdrawn pictures. `pageOnly` skips the header step.
export async function findImage(article,{get,excluded,pageOnly=false}){
  const notes=[],refused=new Set();
  if(Object.hasOwn(excluded,article.id))return {image:null,notes:['withdrawn']};
  const request=async(platform,url)=>{
    let response;
    try{response=await get(url);}
    catch(error){notes.push(`${platform}: failed (${error.message})`);return null;}
    if(response.ok)return response;
    const denied=refusals.includes(response.status);
    if(denied)refused.add(platform);
    notes.push(`${platform}: ${denied?'refused':'failed'} (HTTP ${response.status})`);
    return null;
  };
  const picture=async(from,platform,url)=>{
    const response=await request(platform,url);
    return response&&{from,platform,source:url,bytes:Buffer.from(await response.arrayBuffer())};
  };
  const sourcesOf=platform=>article.sources.filter(source=>source.platform===platform);

  for(const platform of pageOnly?[]:headerPlatforms){
    for(const source of sourcesOf(platform)){
      if(refused.has(platform))continue;
      const lookup=headerLookup[platform];
      const response=await request(platform,lookup.url(source));
      const url=response&&lookup.pick(await response.json());
      const image=url&&await picture('header',platform,url);
      if(image)return {image,notes};
    }
  }
  for(const platform of pagePlatforms){
    for(const source of sourcesOf(platform)){
      if(refused.has(platform))continue;
      const response=await request(platform,source.url);
      if(!response)continue;
      const url=ogImageURL(await response.text());
      if(!url){notes.push(`${platform}: no image`);continue;}
      const image=await picture('ogp',platform,url);
      if(image)return {image,notes};
    }
  }
  return {image:null,notes};
}
