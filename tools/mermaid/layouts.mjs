// Line breaks and spacing per reviewed diagram. Breaks only wrap the original labels, so the wording stays as written.
export const layouts={
  f2c2600a92e989a778bf4d2922548d69e4aebc24333e9788d6556c696be562e1:{
    wide:{padding:0,sequence:{"actorFontSize":14,"messageFontSize":14,"noteFontSize":14,"width":116,"actorMargin":36,"diagramMarginX":12,"diagramMarginY":8,"noteMargin":6,"wrapPadding":4,"messageMargin":32},breaks:[
      "タスクを書いて<br/>grok ラベルを付ける",
      "issue の JSON を POST<br/>（Bearer 鍵つき）",
      "grok を外して<br/>grok:doing を付ける",
      "Actions の仕事は<br/>ここまで（約10秒）",
      "仕事をして<br/>ブランチに push",
      "PR を読んでマージする。<br/>マージで issue が閉じる"
    ]},
    narrow:{padding:4,sequence:{"actorFontSize":14,"messageFontSize":14,"noteFontSize":14,"width":80,"actorMargin":12,"diagramMarginX":2,"diagramMarginY":8,"noteMargin":6,"wrapPadding":4,"messageMargin":32},breaks:[
      "GitHub<br/>issue",
      "GitHub<br/>Actions",
      "タスクを<br/>書いて<br/>grok<br/>ラベルを<br/>付ける",
      "issues.labeled<br/>イベント",
      "issue の<br/>JSON を<br/>POST<br/>（Bearer 鍵<br/>つき）",
      "grok を<br/>外して<br/>grok:doing を<br/>付ける",
      "Actions の<br/>仕事は<br/>ここまで<br/>（約10秒）",
      "仕事をして<br/>ブランチに<br/>push",
      "PR を作り、結果を<br/>コメントする",
      "grok:doing を<br/>外して grok:done<br/>を付ける",
      "PR を読んで<br/>マージする。<br/>マージで<br/>issue が<br/>閉じる"
    ]}
  }
};

export function breakLabels(source,breaks){
  return breaks.reduce((text,label)=>{
    const pattern=new RegExp(label.split("<br/>").map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(" ?"),"g");
    if((text.match(pattern)||[]).length!==1)throw new Error(`Line break does not match exactly one label: ${label}`);
    return text.replace(pattern,()=>label);
  },source);
}
