import {createHash} from 'node:crypto';

// Keyed by the hash of the reviewed source, so a changed original falls back to its own text.
export const mermaidDiagrams={
  f2c2600a92e989a778bf4d2922548d69e4aebc24333e9788d6556c696be562e1:{wide:{file:'grokbot-task-app-sequence.svg',width:755,height:705},narrow:{file:'grokbot-task-app-sequence-narrow.svg',width:410,height:957},alt:'シーケンス図。自分がGitHub issueにタスクを書いてgrokラベルを付け、GitHub Actionsがgrokbotへ送り、grokbotがPRを作って結果をコメントし、自分がマージする流れ。'}
};

export const mermaidPattern=/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g;
const decode=s=>s.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&');
export const mermaidSources=html=>[...html.matchAll(mermaidPattern)].map(match=>{
  const text=decode(match[1]);
  return {text,hash:createHash('sha256').update(text).digest('hex')};
});
