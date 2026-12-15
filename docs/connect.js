// Credentials stay on this device, outside workspace exports.
const sessionKey='atlas-sync-session-v1';
let account=null,baseline=null,busy=false,conflict=null,cloudLabel='Sync off',syncTimer,ready=false;
const identity=c=>c.url+'/'+c.id;
function statusCloud(message){
 cloudLabel=message;
 all('.cloudStatus').forEach(x=>x.textContent=message);
 if(conflict&&!dlg.open&&!$('.cloudWarning'))render()
}
function setAccount(c){
 if(c)localStorage.setItem(sessionKey,JSON.stringify(c));else localStorage.removeItem(sessionKey);
 account=c
}
function startCloud(saved){
 baseline=saved||null;ready=true;
 try{account=JSON.parse(localStorage.getItem(sessionKey))}catch{}
 if(account){statusCloud('Checking sync…');scheduleSync(20)}
}
function scheduleSync(delay=650){
 clearTimeout(syncTimer);
 if(ready&&account&&!conflict&&db)syncTimer=setTimeout(runSync,delay)
}
function syncPanel(){
 if(!ready||!db)return alert('Sync needs working browser storage. Back up any changes first.');
 if(!account){
  modal('Connect devices','<p>Use the same Supabase project and ATLAS account on both devices. Use a trusted browser. This shares your full workspace, including notes, with that project.</p>'+
  input('Project URL','url','','url','required placeholder="https://….supabase.co"')+
  input('Publishable key','key','','text','required placeholder="sb_publishable_…" autocomplete="off"')+
  input('ATLAS email','email','','email','required autocomplete="username"')+
  input('ATLAS password','password','','password','required autocomplete="current-password"')+
  '<p role="status" id="connectMsg">Your session stays on this device. Never enter a Supabase secret key.</p>',async f=>{
   const msg=$('#connectMsg'),btn=$('dialog .save');btn.disabled=true;msg.textContent='Signing in…';
   try{
    const key=f.key.trim(),url=projectURL(f.url,key);
    const c=await login({url,key},{email:f.email.trim(),password:f.password});
    if(!dlg.open||!msg.isConnected)return;
    if(!confirm('Connect to '+c.email+' at '+c.url+'? This allows uploads and downloads of your entire ATLAS workspace.'))return;
    setAccount(c);conflict=null;dlg.close();statusCloud('Checking sync…');render();scheduleSync(10)
   }catch(err){msg.textContent=err.message.startsWith('Use the HTTPS')?err.message:'Sign-in failed. Check the URL, publishable key, confirmed email, password and network.'}
   finally{btn.disabled=false}
  },'Sign in & connect');return
 }
 let actions=B('syncNow','Sync now','primary');
 if(conflict){
  const summary=s=>s.tasks.length+' tasks · '+s.goals.length+' goals · '+s.notes.length+' notes';
  actions='<h3>Choose a workspace</h3><p>Changes overlap or this device contains different records. Download both copies first. Choosing one replaces the other in full.</p><b>This device</b><small>'+summary(state)+'</small>'+B('json','Download local backup','soft')+
   (conflict.remote?'<b>Cloud</b><small>'+summary(conflict.remote.payload)+'</small>'+B('cloudBackup','Download cloud backup','soft')+B('useCloud','Use cloud copy on this device','primary'):'<p>The previously synced cloud record is missing.</p>')+B('useLocal','Upload this device’s copy','danger')
 }
 modal('Device sync','<small>'+e(account.email)+'</small><small>'+e(account.url)+'</small><b class="cloudStatus">'+e(cloudLabel)+'</b>'+actions+'<p>Checks every 20 seconds while open. Edits save here first. Close forms to receive changes. Disconnecting keeps local and cloud records.</p>'+B('disconnect','Disconnect this device','danger'))
}
async function runSync(choice=''){
 if(!ready||!db||!account||busy||document.hidden||dlg.open||(!choice&&conflict))return;
 if(!navigator.onLine){statusCloud('Offline · saved here');return}
 const c=account,local=clone(state),startRev=rev;
 let live=c;
 const valid=()=>db&&live===account&&startRev===rev&&!dlg.open;
 busy=true;statusCloud('Syncing…');
 try{
  if(c.expires<Date.now()+90000){
   const updated=await login(c,{refresh_token:c.refresh});
   if(account!==c)return;
   setAccount(updated);live=updated
  }
  const store=cloudStore(live),known=baseline?.owner===identity(live)?baseline:null;
  const remote=await store.read(known);
  if(!valid()){scheduleSync();return}
  if(remote)validate(remote.payload);
  if(choice&&(!conflict||conflict.rev!==rev||conflict.remote?.revision!==remote?.revision)){
   conflict=null;statusCloud('Rechecking changes…');scheduleSync(50);return
  }
  let next;
  if(choice==='device')next=local;
  else if(choice==='cloud')next=remote.payload;
  else if(!remote)next=known?null:local;
  else if(!known&&equalData(local,fresh()))next=remote.payload;
  else next=reconcile(known?.payload,local,remote.payload,validate);
  if(!next){
   conflict={remote,rev};statusCloud('Sync needs review');return
  }
  let row=remote;
  if(!remote||!equalData(next,remote.payload))row=await store.write(remote?.revision||0,next);
  if(!valid()){conflict=null;scheduleSync();return}
  const changed=!equalData(local,next);
  const newBase={owner:identity(live),revision:row.revision,payload:clone(next)};
  conflict=null;
  if(changed||!known||known.revision!==row.revision){
   baseline=newBase;
   if(changed){state=clone(next);historyStack=[];toast('Updated from cloud')}
   save(false);render()
  }
  statusCloud('Synced · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))
 }catch(err){
  if(live!==account)return;
  if(err.status===409){conflict=null;statusCloud('Rechecking changes…');scheduleSync(1200)}
  else if([400,401,403].includes(err.status))statusCloud('Sync paused · check access or reconnect');
  else if(err.status===404)statusCloud('Sync table missing · run setup SQL');
  else statusCloud('Sync pending · retrying')
 }finally{busy=false}
}
function syncAction(a){
 if(a==='sync')return syncPanel();
 if(a==='cloudBackup'&&conflict?.remote)return download(false,conflict.remote.payload);
 if(a==='disconnect'){
  if(busy)return alert('Wait for the current sync to finish.');
  if(confirm('Remove this device’s saved session? Local data will stay on this device.')){
   setAccount(null);conflict=null;statusCloud('Sync off');dlg.close();render()
  }return
 }
 if(a==='syncNow'){dlg.close();scheduleSync(10);return}
 if(a==='useLocal'||a==='useCloud'){
  if(!confirm(a==='useLocal'?'Replace the entire cloud workspace with this device’s records?':'Replace all records on this device with the cloud copy?'))return;
  dlg.close();runSync(a==='useLocal'?'device':'cloud')
 }
}
window.addEventListener('online',()=>scheduleSync(50));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleSync(100)});
setInterval(()=>{if(!document.hidden&&account&&!busy&&!conflict)runSync()},20000);
