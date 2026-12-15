const test=require('node:test'),assert=require('node:assert/strict');
const {fresh,add,validate}=require('./docs/model.js');
const {reconcile,equalData,projectURL,cloudStore,login}=require('./docs/sync.js');
const fs=require('node:fs'),vm=require('node:vm');
const url='https://example.supabase.co',key='sb_publishable_example',account={url,key,id:'abc',access:'token',expires:Date.now()+1000000};
const base=fresh();
add(base,['2026-12-15','2026-12-16'],[{name:'CCNA',cat:'Study',minutes:30,target:1,unit:'Check',on:[2,3]}]);
const copy=()=>structuredClone(base);
test('ignore JSON key order from postgres',()=>assert.ok(equalData({b:1,a:2},{a:2,b:1})));
test('reject secret keys and non-project URLs',()=>{
 assert.throws(()=>projectURL(url,'sb_secret_test'));assert.throws(()=>projectURL(url+'.invalid',key));assert.equal(projectURL(url+'/',key),url)
});
test('split task edits merge',()=>{let a=copy(),b=copy();a.tasks[0].value=b.tasks[1].value=1;assert.deepEqual(reconcile(base,a,b,validate).tasks.map(t=>t.value),[1,1])});
test('delete versus edit stops',()=>{let a=copy(),b=copy();a.tasks.shift();b.tasks[0].value=1;assert.equal(reconcile(base,a,b,validate),null)});
test('rest versus completed stops',()=>{let a=copy(),b=copy();a.rest.push(a.tasks[0].day);b.tasks[0].value=1;assert.equal(reconcile(base,a,b,validate),null)});
test('separate device without common base asks',()=>assert.equal(reconcile(null,copy(),fresh(),validate),null));
test('simultaneous note edits require review',()=>{let a=copy(),b=copy();a.notes.push({link:'',body:'one',day:'2026-12-15'});b.notes.push({link:'',body:'two',day:'2026-12-15'});assert.equal(reconcile(base,a,b,validate),null)});
test('conditional write rejects stale revision',async t=>{
 t.mock.method(global,'fetch',async(u,opts)=>{assert.match(u,/owner=eq.abc&revision=eq.3/);assert.equal(opts.method,'PATCH');assert.equal(opts.headers.Authorization,'Bearer token');return Response.json([])});
 await assert.rejects(cloudStore(account).write(3,base),{status:409})
});
test('session refresh uses token without saving password',async t=>{
 t.mock.method(global,'fetch',async(u,opts)=>{assert.match(u,/grant_type=refresh_token/);return Response.json({access_token:'new',refresh_token:'rotated',user:{id:'abc'},expires_in:3600})});
 let result=await login(account,{refresh_token:'old'});assert.equal(result.refresh,'rotated');assert.equal(result.password,undefined)
});
function devices(){
 let row=null;
 const fake=async(u,opts)=>{
  if(!opts.method||opts.method==='GET')return Response.json(row?[row]:[]);
  if(opts.method==='POST'&&row)return new Response('',{status:409});
  if(opts.method==='PATCH'&&!u.includes('revision=eq.'+row.revision+'&'))return Response.json([]);
  row=JSON.parse(opts.body);return Response.json([row])
 };
 function device(state){
  const d=vm.createContext({state,session:account,fetch:fake,navigator:{onLine:true},window:{addEventListener(){}},document:{addEventListener(){}},localStorage:{},db:true,dlg:{open:false},historyStack:[],rev:0,render(){},toast(){},save(){},clone:structuredClone,all:()=>[],$:()=>null,setTimeout:()=>0,clearTimeout(){},setInterval(){},AbortController});
  for(const name of ['model','sync','connect'])vm.runInContext(fs.readFileSync('docs/'+name+'.js','utf8'),d);
  vm.runInContext('ready=true;account=session',d);
  d.run=(choice='')=>vm.runInContext('runSync('+JSON.stringify(choice)+')',d);
  d.status=()=>vm.runInContext('cloudLabel',d);return d
 }
 return {device,row:()=>row};
}
test('PC to phone initial download, phone to PC update',async()=>{
 const {device}=devices(),a=device(copy()),b=device(fresh());await a.run();await b.run();assert.equal(b.state.tasks.length,2);
 b.state.tasks[1].value=1;await b.run();await a.run();assert.equal(a.state.tasks[1].value,1)
});
test('offline changes reconcile on reconnect',async()=>{
 const {device}=devices(),a=device(copy()),b=device(fresh());await a.run();await b.run();
 b.navigator.onLine=false;b.state.tasks[0].value=1;await b.run();assert.match(b.status(),/Offline/);
 a.state.tasks[1].value=1;await a.run();b.navigator.onLine=true;await b.run();await a.run();assert.ok(a.state.tasks.every(t=>t.value===1))
});
test('conflicting edit pauses; explicit cloud choice resolves',async()=>{
 const {device,row}=devices(),a=device(copy()),b=device(fresh());await a.run();await b.run();
 a.state.budget=10;b.state.budget=20;await a.run();await b.run();assert.match(b.status(),/review/);assert.equal(row().payload.budget,10);await b.run('cloud');assert.equal(b.state.budget,10)
});
test('an open edit dialog defers pull',async()=>{
 const {device}=devices(),a=device(copy()),b=device(fresh());await a.run();b.dlg.open=true;await b.run();assert.equal(b.state.tasks.length,0);b.dlg.open=false;await b.run();assert.equal(b.state.tasks.length,2)
});
