const base = 'https://test.ooobs.ru/api/v3';
export async function fetchAll(source, token) {
  const items = [];
  let page = 1, totalPages;
  do {
    let data;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`${base}/${source}?page=${page}`, {headers:{'X-Auth-Token':token}, signal:AbortSignal.timeout(10000), cache:'no-store'});
        if (!res.ok) throw Error(`HTTP ${res.status}`);
        data = await res.json();
        if (!Array.isArray(data.items) || !Number.isInteger(data.total_pages) || data.total_pages < 0) throw Error('Invalid response');
        break;
      } catch (e) {
        if (attempt === 2) throw Error(`${source} page ${page}: ${e.message}`);
        await new Promise(r=>setTimeout(r, 300 * 2**attempt));
      }
    }
    totalPages = data.total_pages;
    items.push(...data.items); page++;
  } while (page <= totalPages);
  return items;
}
export function phone(value) {
  const s = String(value ?? '').trim();
  if (!/^[+\d\s().-]+$/.test(s)) return null;
  let d = s.replace(/\D/g,'');
  if (d.length === 10 && !s.startsWith('+')) d = '7'+d;
  if (d.length === 11 && d[0] === '8' && !s.startsWith('+')) d = '7'+d.slice(1);
  return /^7\d{10}$/.test(d) ? '+'+d : null;
}
export function email(value) {
  const s = String(value ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}
const unique = a => [...new Set(a.filter(Boolean))];
const arr = x => Array.isArray(x) ? x : [];
class DSU {
  constructor(n) { this.p=Array.from({length:n},(_,i)=>i); this.size=Array(n).fill(1); }
  find(i) { while(this.p[i]!==i){this.p[i]=this.p[this.p[i]];i=this.p[i];}return i; }
  union(a,b){a=this.find(a);b=this.find(b);if(a===b)return;if(this.size[a]<this.size[b])[a,b]=[b,a];this.p[b]=a;this.size[a]+=this.size[b];}
}
function normalize(r,source){
  const crm=source==='crm';
  return {source, name:String((crm?r.name:r.full_name)??'').trim(),
    phones:unique((crm?[r.phone]:arr(r.contacts?.phones)).map(phone)),
    emails:unique((crm?[r.email]:arr(r.contacts?.emails)).map(email)),
    amount:Number((crm?r.amount:r.balance)??0), time:Date.parse(crm?r.updated_at:r.changed)};
}
const nameKey=s=>s.toLowerCase().replace(/ё/g,'е').trim().split(/\s+/).sort().join(' ');
export function merge(crm,erp){
  const records=[];let dropped=0;
  for(const [source,items] of [['crm',crm],['erp',erp]]) for(const raw of items){
    if(source==='crm' && String(raw.status).trim().toLowerCase()==='spam'){dropped++;continue;}
    const r=normalize(raw,source);
    if(!r.phones.length&&!r.emails.length){dropped++;continue;}
    if(!Number.isFinite(r.amount)) throw Error('Invalid amount');
    records.push(r);
  }
  const contacts=new Map();
  for(const [i,r] of records.entries()) for(const k of [...r.phones,...r.emails]){
    if(!contacts.has(k))contacts.set(k,[]);contacts.get(k).push(i);
  }
  // Build independent evidence first: contacts shared by at most two records.
  const evidence=new DSU(records.length);
  for(const ids of contacts.values()) if(ids.length===2)evidence.union(...ids);
  const common=new Set();
  for(const [k,ids] of contacts){
    if(ids.length<3)continue;
    // Same independently linked component or same normalized name is evidence
    // of repeated records, not three different people. Names never merge output.
    const local=new DSU(ids.length), roots=new Map(), names=new Map();
    ids.forEach((id,j)=>{
      const root=evidence.find(id), name=nameKey(records[id].name);
      if(roots.has(root))local.union(j,roots.get(root));else roots.set(root,j);
      if(name){if(names.has(name))local.union(j,names.get(name));else names.set(name,j);}
    });
    if(new Set(ids.map((_,j)=>local.find(j))).size>=3)common.add(k);
  }
  const graph=new DSU(records.length);
  for(const [k,ids] of contacts)if(!common.has(k))for(let j=1;j<ids.length;j++)graph.union(ids[0],ids[j]);
  const groups=new Map();
  for(const [i,r] of records.entries()){
    const root=graph.find(i);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(r);
  }
  const clients=[];
  console.info('Shared contacts:', [...common].sort().join(', '));
  for(const group of groups.values()){
    const latest=group.reduce((a,b)=>(Number.isFinite(b.time)?b.time:-Infinity)>(Number.isFinite(a.time)?a.time:-Infinity)?b:a);
    const amount=Number(group.reduce((sum,r)=>sum+r.amount,0).toFixed(10));
    if(amount<200)continue;
    clients.push({name:latest.name,phones:unique(group.flatMap(r=>r.phones)).filter(x=>!common.has(x)).sort(),emails:unique(group.flatMap(r=>r.emails)).filter(x=>!common.has(x)).sort(),amount,sources:unique(group.map(r=>r.source)).sort()});
  }
  return {clients,stats:{crm_fetched:crm.length,erp_fetched:erp.length,records_dropped:dropped,duplicates_merged:records.length-groups.size,unique_clients:clients.length}};
}
export async function sync(token=process.env.API_TOKEN){
  if(!token)throw Error('API_TOKEN is missing');
  const [crm,erp]=await Promise.all([fetchAll('crm',token),fetchAll('erp',token)]);
  return merge(crm,erp);
}
