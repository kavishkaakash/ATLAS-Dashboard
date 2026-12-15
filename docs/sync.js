// State has no per-record UUIDs. Only independently keyed task changes merge.
// Collections without stable identity require a choice on concurrent edits.
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const equalData=(a,b)=>canonical(a)===canonical(b);
function reconcile(base,local,remote,check){
 function pick(b,l,r){
  if(equalData(l,r)||equalData(b,r))return l;
  if(equalData(b,l))return r;
  throw Error('conflict')
 }
 if(!base)return equalData(local,remote)?local:null;
 try{
  const result={};
  for(const k of Object.keys(local)){
   if(k!=='tasks'){result[k]=pick(base[k],local[k],remote[k]);continue}
   const maps=[base,local,remote].map(s=>new Map(s.tasks.map(t=>[t.day+t.name.trim().toLowerCase(),t])));
   const keys=new Set(maps.flatMap(m=>Array.from(m.keys())));
   result.tasks=Array.from(keys,id=>pick(...maps.map(m=>m.get(id)))).filter(Boolean)
  }
  return check(result)
 }catch{return null}
}
function projectURL(url,key){
 url=url.trim().replace(/\/$/,'');
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error('Use the HTTPS project URL and sb_publishable_ key from Supabase.');
 return url
}
async function requestCloud(c,path,method='GET',body,auth=true){
 const headers={apikey:c.key,'Content-Type':'application/json'};
 if(auth){headers.Authorization='Bearer '+c.access;if(method!=='GET')headers.Prefer='return=representation'}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  let response=await fetch(projectURL(c.url,c.key)+path,{method,headers,body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:controller.signal});
  if(!response.ok)throw Object.assign(Error('Cloud request failed'),{status:response.status});
  return await response.json()
 }finally{clearTimeout(timer)}
}
async function login(c,credentials){
 let grant=credentials.password?'password':'refresh_token';
 const token=await requestCloud(c,'/auth/v1/token?grant_type='+grant,'POST',credentials,false);
 if(!token.access_token||!token.refresh_token||!token.user?.id||(c.id&&c.id!==token.user.id))throw Error('Invalid account');
 return {...c,id:token.user.id,email:token.user.email,access:token.access_token,refresh:token.refresh_token,expires:Date.now()+token.expires_in*1000}
}
function cloudStore(c){
 const table='/rest/v1/atlas_sync_v1',mine=table+'?owner=eq.'+encodeURIComponent(c.id);
 return {
  async read(known){
   let rows=await requestCloud(c,mine+'&select=revision');
   if(!rows.length)return null;
   if(known&&known.revision===rows[0].revision)return known;
   let data=await requestCloud(c,mine+'&select=revision,payload');
   if(!data[0]?.payload||!Number.isSafeInteger(data[0].revision))throw Error('Invalid cloud row');
   return data[0]
  },
  async write(revision,payload){
   const value={revision:revision+1,payload};
   let rows=revision?await requestCloud(c,mine+'&revision=eq.'+revision+'&select=revision','PATCH',value):
    await requestCloud(c,table+'?select=revision','POST',{...value,owner:c.id});
   if(rows[0]?.revision!==value.revision)throw Object.assign(Error('Concurrent update'),{status:409});
   return value
  }
 }
}
if(typeof module!=='undefined')module.exports={reconcile,equalData,projectURL,cloudStore,login};
