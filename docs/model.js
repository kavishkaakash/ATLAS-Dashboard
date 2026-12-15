const starters={'Education':['CCNA','OUSL','IELTS','Python','Full-stack development','Linux'],Development:['KAI','ATLAS','Web projects'],Business:['Pinterest affiliate marketing','Print-on-demand','Faceless content','Fiverr'],Career:['Job applications','Professional certifications','Germany preparation']};
const fresh=()=>({atlas:1,budget:480,tasks:[],goals:[],notes:[],templates:[],rest:[],activities:Object.entries(starters).flatMap(([cat,list])=>list.map(name=>({name,cat})))});
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=s=>new Date(s+'T12:00:00'), shift=(s,n)=>{let d=date(s);d.setDate(d.getDate()+n);return iso(d)};
const month=s=>s.slice(0,7), first=s=>month(s)+'-01', week=s=>shift(s,-((date(s).getDay()+6)%7));
function span(start,end){
 let a=[];for(let s=start;s<=end&&a.length<3660;s=shift(s,1))a.push(s);return a
}
const days=s=>{let d=date(first(s));d.setMonth(d.getMonth()+1,0);return span(first(s),iso(d))};
const key=s=>s.trim().toLowerCase(), same=(a,b)=>key(a)===key(b);
const locked=t=>t.value>0||t.actual>0;
const off=(s,t)=>t.skip||s.rest.includes(t.day);
const status=(s,t)=>off(s,t)?'Rest':t.value>=t.target?'Complete':t.value?'Partial':'Pending';
function add(s,dates,rules){
 let seen=new Set(s.tasks.map(t=>t.day+key(t.name))),count=0;
 for(const day of dates)for(const r of rules){
  let k=day+key(r.name);
  if(seen.has(k)||s.rest.includes(day)||!r.on.includes(date(day).getDay()))continue;
  seen.add(k);s.tasks.push({...r,day,value:0,actual:0,skip:false});count++
 }
 return count
}
function stats(s,rows,today){
 let active=rows.filter(t=>!off(s,t)&&t.day<=today),done=active.filter(t=>t.value>=t.target).length;
 return {count:active.length,done,left:active.length-done,pct:active.length?Math.round(100*active.reduce((a,t)=>a+Math.min(1,t.value/t.target),0)/active.length):0,planned:active.reduce((a,t)=>a+t.minutes,0),actual:active.reduce((a,t)=>a+t.actual,0)}
}
function goal(s,g,today){
 let value=g.name?s.tasks.filter(t=>same(t.name,g.name)&&t.unit===g.unit&&t.day<=today&&!off(s,t)).reduce((a,t)=>a+t.value,0):g.steps.filter(m=>m.done).length;
 let target=g.name?g.target:g.steps.length;
 return {value,target,pct:target?Math.min(100,Math.floor(100*value/target+1e-8)):0}
}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&iso(date(d))===d;
function validate(s){
 const str=x=>typeof x==='string',label=x=>str(x)&&!!x.trim(),num=x=>Number.isFinite(x)&&x>=0,bool=x=>typeof x==='boolean',arr=(a,f)=>Array.isArray(a)&&a.every(f);
 const activity=t=>label(t.name)&&label(t.cat);
 const rule=t=>activity(t)&&['Check','Hours','Quantity'].includes(t.unit)&&num(t.target)&&t.target>0&&(t.unit!=='Check'||t.target===1)&&num(t.minutes)&&arr(t.on,n=>Number.isInteger(n)&&n>=0&&n<=6);
 if(!s||s.atlas!==1||!num(s.budget)||!arr(s.activities,activity)||!arr(s.rest,validDate)||
 !arr(s.tasks,t=>rule(t)&&validDate(t.day)&&num(t.value)&&num(t.actual)&&bool(t.skip)&&!(locked(t)&&off(s,t)))||
 new Set(s.tasks.map(t=>t.day+key(t.name))).size!==s.tasks.length||
 !arr(s.templates,t=>label(t.title)&&arr(t.rules,rule))||
 !arr(s.notes,n=>label(n.body)&&str(n.link)&&validDate(n.day))||
 !arr(s.goals,g=>label(g.title)&&validDate(g.day)&&str(g.name)&&str(g.unit)&&num(g.target)&&g.target>0&&arr(g.steps,m=>label(m.title)&&bool(m.done))))throw Error('Invalid or incompatible ATLAS data.');
 return s
}
if(typeof module!=='undefined')module.exports={fresh,days,span,week,add,stats,status,goal,validate,locked};
