// Months come from the first publication date (already Japan time), never from the on-site date or the clock.
export function groupByMonth(articles){
  const months=new Map();
  for(const article of articles){
    const key=article.earliestPublishedAt.slice(0,7);
    if(!months.has(key))months.set(key,[]);
    months.get(key).push(article);
  }
  return [...months.keys()].sort().reverse().map(key=>{
    const [year,month]=key.split('-').map(Number);
    return {key,label:`${year}年${month}月`,year,month,articles:months.get(key)};
  });
}
