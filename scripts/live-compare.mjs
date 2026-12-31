import crypto from 'node:crypto';

const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
// Cloudflare's existing email protection encodes visible email text in transit.
// Normalize only that reversible transform; retain raw hashes in the report.
const normalizeEmailProtection=html=>html
  .replace(/<(a|span)\b[^>]*class="__cf_email__"[^>]*data-cfemail="([a-f0-9]+)"[^>]*>[\s\S]*?<\/\1>/gi,(_,tag,hex)=>{
    const bytes=Buffer.from(hex,'hex'), key=bytes[0];
    return Buffer.from(bytes.subarray(1).map(byte=>byte^key)).toString('utf8').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  })
  .replace(/<script data-cfasync="false" src="\/cdn-cgi\/scripts\/[a-f0-9]+\/cloudflare-static\/email-decode\.min\.js"><\/script>/g,'');

// Cloudflare's Search for Agents adds these four tags in transit, as one run right before the canonical link.
// The place comes from the build, and no < or > in a value keeps markup from hiding in it.
const agentMetaRun=new RegExp(`^${['instructions','endpoint','method','documentation'].map(name=>`<meta name="agent:${name}" content="[^"<>]*">`).join('')}$`);
const onlyAddsAgentMeta=(built,html)=>{
  const at=built.indexOf('<link rel="canonical" ');
  if(at<0)return false;
  const before=built.slice(0,at), after=built.slice(at);
  return html.startsWith(before)&&html.endsWith(after)&&agentMetaRun.test(html.slice(before.length,-after.length));
};

const lines=text=>text.replace(/\r\n?/g,'\n').trim();

// Returns how the live bytes matched the build, or null when they do not.
export function compareLive(file,local,live){
  if(sha(local)===sha(live))return 'exact';
  if(file.endsWith('.html')){
    const email=normalizeEmailProtection(live.toString('utf8'));
    if(sha(Buffer.from(email))===sha(local))return 'cloudflare-email-normalized';
    if(onlyAddsAgentMeta(local.toString('utf8'),email))return 'without-agent-meta';
  }
  // Cloudflare adds its own crawler rules around robots.txt; the built block must still be there, unbroken.
  if(file==='robots.txt'){
    const built=lines(local.toString('utf8'));
    if(built&&`\n${lines(live.toString('utf8'))}\n`.includes(`\n${built}\n`))return 'contains-build';
  }
  return null;
}
