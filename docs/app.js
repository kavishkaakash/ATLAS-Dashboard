'use strict';
const $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q));
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 sync:'M4 11a8 8 0 0 1 14-4l2 3m0-6v6h-6M20 13a8 8 0 0 1-14 4l-2-3m0 6v-6h6',
 Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Schedule:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-14 5h2m4 0h2',
 Tracker:'M4 20v-6m6 6V5m6 15V9m5 11V3',
 Goals:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-4 4V4l4-2v3h3l-3 3z',
 Notes:'M5 3h14q1 0 1 1v11l-6 6H5q-1 0-1-1V4q0-1 1-1M14 21v-6h6M8 8h8m-8 4h5',
 check:'M5 12l4 4L19 6',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
 undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8', moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 1 0 16 0V6M4 12a8 3 0 1 0 16 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
 done:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',flag:'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
 more:'M5 12h.2m6.8 0h.2m6.8 0h.2', list:'M4 6l1 1 3-3m3 2h9M4 12l1 1 3-3m3 2h9M4 18l1 1 3-3m3 2h9',
 edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4'
};
const I=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const B=(action,label,cls='',icon='',title='')=>`<button type="button" data-act="${e(action)}" class="${cls}" ${title?'aria-label="'+e(title)+'" title="'+e(title)+'"':''}>${icon?I(icon):''}${label}</button>`;
const icon=(a,k,title)=>B(a,'','icon',k,title), bar=p=>`<div class="bar"><i style="width:${p}%"></i></div>`;
const fmt=(s,opt={month:'short',day:'numeric'})=>date(s).toLocaleDateString('en-US',opt);
const time=n=>n>=60?Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':''):n+'m';
const dec=n=>Number(n.toFixed(3)), clone=x=>JSON.parse(JSON.stringify(x));
const tabs=['Dashboard','Schedule','Tracker','Goals','Notes'], weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
let today=iso(new Date()),cursor=today,tab=tabs[0],mode='Month',state=fresh(),db,historyStack=[],timer,saveStatus='Saved locally',filter='',rev=0;
const rows=d=>state.tasks.filter(t=>t.day===d), statsFor=list=>stats(state,list,today);
const dlg=$('dialog');
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',3600)}
dlg.addEventListener('close',()=>{if(!dlg.open&&account&&!busy&&!conflict)scheduleSync(900)});
function start(){
 let req=indexedDB.open('atlas-personal-local-1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('workspace');
 req.onsuccess=()=>{db=req.result;let read=db.transaction('workspace').objectStore('workspace').get('current');
 read.onsuccess=()=>{try{if(read.result){rev=read.result.rev;state=validate(read.result.state)}startCloud(read.result?.baseline);render()}catch{unavailable()}};read.onerror=unavailable};
 req.onerror=unavailable
}
function unavailable(){db=null;saveStatus='Temporary session';render();toast('Storage unavailable. Export a backup before closing.')}
function save(push=true){
 if(!db)return;
 const tx=db.transaction('workspace','readwrite'),store=tx.objectStore('workspace'),read=store.get('current'),old=rev++;
 read.onsuccess=()=>{if((read.result?.rev||0)!==old){tx.abort();return}store.put({rev:old+1,state:snapshot,baseline:anchor},'current')};
 const snapshot=clone(state),anchor=clone(baseline);
 tx.oncomplete=()=>{if(push&&account&&!conflict){statusCloud('Saved here · sync pending');scheduleSync()}};

 tx.onabort=()=>{db=null;saveStatus='Unsaved changes';render();alert('Storage failed or another tab changed your data. Export your work before reloading.')}
}
function commit(fn,msg=''){
 const before=clone(state);
 try{fn();validate(state)}catch(err){state=before;alert(err.message);return}
 historyStack.push(before);if(historyStack.length>15)historyStack.shift();
 dlg.close();save();render();if(msg)toast(msg)
}
function render(){
 const dark=document.body.classList.contains('dark');
 $('aside').innerHTML=`<div class="brand"><svg viewBox="0 0 40 36" fill="currentColor"><path d="M1 34 18 2h5L9 34zm13 0L25 12l14 22H28l-5-9-4 9z"/></svg>ATLAS</div><div class="tag">Your life. Your direction.</div><nav>${tabs.map(k=>B(k,k,k===tab?'active':'',k)).join('')}</nav><footer>${B('sync','Device sync','','sync')}<small class="cloudStatus">${e(cloudLabel)}</small>${B('data','Data & backup','','db')}<small>${I(db?'done':'circle')}${saveStatus}</small></footer>`;
 const actions={Dashboard:['new','Add task'],Schedule:['generate','Plan month'],Tracker:['new','Add task'],Goals:['goal','Add goal'],Notes:['note','Add note']}[tab];
 $('header').innerHTML=`<div><h1>${tab}</h1><small>${I('Schedule')}${fmt(today,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</small></div><div class="row">${icon('undo','undo','Undo last change')}${icon('theme',dark?'sun':'moon','Switch theme')}<span class="mobile">${icon('data','db','Data and backup')}</span>${B(actions[0],actions[1],'primary','plus')}</div>`;
 $('[data-act=undo]').disabled=!historyStack.length;
 $('#view').innerHTML=({Dashboard:dashboard,Schedule:schedule,Tracker:tracker,Goals:goals,Notes:notes})[tab]();
 if(conflict)$('#view').insertAdjacentHTML('afterbegin','<div class="cloudWarning">'+B('sync','Sync needs review · Compare copies','soft','db')+'</div>');
 if(tab==='Notes')$('#search').oninput=ev=>{filter=ev.target.value;$('#cards').innerHTML=noteCards()};
}
function dashboard(){
 let list=rows(today),d=statsFor(list),m=statsFor(state.tasks.filter(t=>month(t.day)===month(today)));
 let deadlines=[...state.goals.filter(g=>goal(state,g,today).pct<100).map(g=>({day:g.day,name:g.title,a:'goal:'+state.goals.indexOf(g)})),...state.tasks.filter(t=>t.day>today&&!off(state,t)).map(t=>({...t,a:'task:'+state.tasks.indexOf(t)}))].sort((a,b)=>a.day.localeCompare(b.day)).slice(0,4);
 return `<section class="hero"><div class="ring" style="--p:${d.pct}%"><div><strong>${d.pct}%</strong>Complete</div></div><div><h2>Today’s progress</h2><div class="numbers">${[['done',d.done,'Completed'],['circle',d.left,'Remaining'],['clock',time(d.planned),'Planned'],['Tracker',time(d.actual),'Logged']].map(([k,v,l])=>`<div><b>${I(k)}${v}</b>${l}</div>`).join('')}</div></div></section>
 <div class="columns"><section class="card daily"><div class="split"><h2>${I('list')}Today’s schedule</h2>${B('Schedule','View schedule','link')}</div>${warning(today)}
 ${list.length?taskList(list):`<div class="empty"><div class="paper"><i></i><b>✓</b></div><h3>${state.rest.includes(today)?'Enjoy your rest day':'No tasks scheduled today'}</h3><p>${state.rest.includes(today)?'This day is excluded from your stats.':'Add a task or plan your month in one go.'}</p>${B('generate','Plan month','soft','Schedule')}</div>`}</section>
 <div class="stack"><section class="card"><div class="split"><h2>${I('Tracker')}Monthly overview</h2>${B('Tracker',fmt(today,{month:'short'}),'soft small')}</div>
 <div class="split meter"><strong>${m.pct}%</strong><small>${m.done} of ${m.count} tasks complete</small></div>${bar(m.pct)}
 <div class="week">${span(week(today),shift(week(today),6)).map((s,i)=>{let a=statsFor(rows(s));return B('day:'+s,`<span>${weekdays[i]}</span><b style="--p:${a.pct}%"><i>${+s.slice(-2)}</i></b>`,s===today?'current':'','',s+' · '+a.pct+'%')}).join('')}</div></section>
 <section class="card"><div class="split"><h2>${I('flag')}Upcoming deadlines</h2>${icon('goal','plus','New goal')}</div>${deadlines.length?deadlines.map(x=>B(x.a,e(x.name)+'<small>'+fmt(x.day)+'</small>','deadline')).join(''):'<p class="center">No upcoming deadlines</p>'}</section></div></div>`
}
function warning(day){
 const load=rows(day).filter(t=>!off(state,t)).reduce((a,t)=>a+t.minutes,0);
 return load>state.budget?`<p class="warn">${time(load)} planned · ${time(load-state.budget)} over budget</p>`:''
}
function taskList(list){return list.map(t=>{
 const i=state.tasks.indexOf(t),st=status(state,t);
 return `<div class="task">${B('toggle:'+i,st==='Complete'?I('check'):st==='Partial'?'−':st==='Rest'?'☾':'','tick '+st,'','Toggle '+t.name)}${B('task:'+i,`<span>${e(t.name)}<small>${e(t.cat)} · ${time(t.minutes)} planned · ${time(t.actual)} logged</small></span><small>${t.unit==='Check'||st==='Rest'?st:t.value+'/'+t.target+' '+t.unit}</small>`,'detail')} ${icon('task:'+i,'edit','Edit '+t.name)}</div>`
}).join('')||'<p class="center">No tasks planned.</p>'}
function period(track=false){
 let label=track||mode==='Month'?fmt(cursor,{month:'long',year:'numeric'}):mode==='Week'?fmt(week(cursor))+' – '+fmt(shift(week(cursor),6)):fmt(cursor,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
 return `<div class="row">${icon('prev','left','Previous')}<b>${label}</b>${icon('next','right','Next')}${B('today','Today','soft')}</div>`
}
function schedule(){
 let dates=mode==='Month'?days(cursor):mode==='Day'?[cursor]:span(week(cursor),shift(week(cursor),6));
 return `<section class="card"><div class="split wrap">${period()}<div class="row">${['Day','Week','Month'].map(k=>B(k,k,k===mode?'soft':'')).join('')}</div></div>
 <div class="row wrap tools">${B('new','Add task','primary','plus')}${B('rest','Rest days')}${B('bulk','Bulk edit')}${B('budget','Budget · '+time(state.budget))}${B('activities','Activities')}</div>
 ${mode==='Month'?`<div class="calendar">${weekdays.map(d=>'<small>'+d+'</small>').join('')}${dates.map((d,i)=>{
 let a=rows(d).filter(t=>!off(state,t));return `<button class="cell ${d===today?'soft':''}" data-act="day:${d}" style="${i?'':'grid-column:'+((date(d).getDay()+6)%7+1)}">${+d.slice(-2)}${state.rest.includes(d)?'<small>Rest</small>':a.length?'<small>'+a.length+' task'+(a.length>1?'s':'')+'</small><span>'+e(a[0].name)+'</span>':''}${warning(d)?'<em>!</em>':''}</button>`}).join('')}</div><p>Select a date to view or edit tasks. “!” marks days over budget.</p>`:dates.map(d=>`<div class="split line"><b>${fmt(d,{weekday:'long',month:'short',day:'numeric'})} ${state.rest.includes(d)?'· Rest':''}</b>${icon('new:'+d,'plus','Add task on '+d)}</div>${warning(d)}${taskList(rows(d))}`).join('')}</section>`
}
function tracker(){
 let list=state.tasks.filter(t=>month(t.day)===month(cursor)),names=[...new Map(list.map(t=>[key(t.name),t.name])).values()],m=statsFor(list);
 return `<section class="card"><div class="split wrap">${period(true)}<b>${m.pct}% · ${m.done}/${m.count} complete to date</b></div><p>Tap a box to complete. Tap the value to record time, partial work or rest.</p>
 ${names.length?`<div class="scroll"><table><thead><tr><th>Date</th>${names.map(n=>'<th>'+e(n)+'</th>').join('')}<th>Progress</th></tr></thead><tbody>${days(cursor).map(d=>`<tr class="${d===today?'highlight':''}"><th>${B('day:'+d,fmt(d))}</th>${names.map(n=>{
 let t=list.find(x=>x.day===d&&same(x.name,n)),i=state.tasks.indexOf(t),st=t&&status(state,t);
 return '<td>'+(t?B('toggle:'+i,st==='Complete'?'✓':st==='Partial'?'−':st==='Rest'?'☾':'','tick '+st,'','Toggle '+n+' '+d)+B('task:'+i,t.unit==='Check'||st==='Rest'?st:t.value+'/'+t.target+(t.unit==='Hours'?'h':''),'small'):state.rest.includes(d)?'Rest':'—')+'</td>'
 }).join('')}<td>${statsFor(rows(d)).count?statsFor(rows(d)).pct+'%':'—'}</td></tr>`).join('')}</tbody></table></div>`:empty('No activities this month','generate','Plan month')}</section>`
}
function empty(msg,a,l){return '<div class="empty"><h3>'+msg+'</h3>'+B(a,l,'soft','plus')+'</div>'}
function goals(){return '<div class="grid">'+(state.goals.map((g,i)=>{
 let r=goal(state,g,today);return `<section class="card"><div class="split"><h2>${e(g.title)}</h2>${icon('goal:'+i,'edit','Edit goal')}</div><p>Due ${fmt(g.day,{dateStyle:'medium'})} · ${e(g.name||'Milestones')}</p><div class="split"><b>${dec(r.value)} / ${r.target} ${e(g.unit)}</b><b>${r.pct}%</b></div>${bar(r.pct)}${g.steps.map((m,j)=>B('step:'+i+','+j,e(m.title),'step',m.done?'done':'circle')).join('')}${B('gn:'+i,'Add note','link','plus')}</section>`
}).join('')||empty('Set your first goal','goal','Create goal'))+'</div>'}
function notes(){return `<input id="search" type="search" placeholder="Search notes…" aria-label="Search notes" value="${e(filter)}"><div class="grid" id="cards">${noteCards()}</div>`}
function noteCards(){return state.notes.map((n,i)=>key(n.link+n.body+n.day).includes(key(filter))?`<section class="card"><div class="split"><b>${e(n.link)} · ${n.day}</b>${icon('note:'+i,'edit','Edit note')}</div><div class="body">${e(n.body)}</div></section>`:'').join('')||empty(filter?'No matching notes':'Capture a thought','note','New note')}
const input=(label,name,value='',type='text',extra='required')=>`<label>${label}<input name="${name}" type="${type}" value="${e(value)}" ${extra} ${type==='date'?'min="1900-01-01" max="9998-12-31"':''}></label>`;
const num=(label,name,v,min=0,step=1)=>input(label,name,v,'number',`required min="${min}" step="${step}"`);
const options=(items,v)=>items.map(x=>`<option ${x===v?'selected':''} value="${e(x)}">${e(x)}</option>`).join('');
const select=(l,n,items,v)=>`<label>${l}<select name="${n}">${options(items,v)}</select></label>`;
const area=(l,n,v='',req='')=>`<label>${l}<textarea name="${n}" ${req}>${e(v)}</textarea></label>`;
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
function modal(title,body,submit,label='Save'){
 dlg.innerHTML=`<form><div class="split"><h2>${title}</h2>${icon('close','close','Close')}</div>${body}${submit?'<button class="primary save">'+label+'</button>':''}</form>`;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
 $('form').onsubmit=ev=>{ev.preventDefault();if(submit)submit(Object.fromEntries(new FormData(ev.target)))}
}
const catList=()=>'<datalist id="cats">'+options([...new Set(state.activities.map(a=>a.cat))])+'</datalist>';
function remember(a){
 let old=state.activities.find(x=>same(x.name,a.name));
 if(!old)state.activities.push({name:a.name,cat:a.cat})
}
function activityFields(a={},frozen=false){
 return input('Activity','name',a.name,'text','required list="names" '+(frozen?'readonly':''))+'<datalist id="names">'+options(state.activities.map(a=>a.name))+'</datalist>'+input('Category','cat',a.cat||'Personal','text','required list="cats"')+catList()
}
function wireName(){
 $('[name=name]').oninput=ev=>{let a=state.activities.find(x=>same(x.name,ev.target.value));if(a)$('[name=cat]').value=a.cat}
}
const units=['Check','Hours','Quantity'];
const every=[1,2,3,4,5,6,0];
const checks=(a=every)=>'<div class="checks">'+weekdays.map((d,j)=>`<label><input type="checkbox" value="${every[j]}" ${a.includes(every[j])?'checked':''}>${d}</label>`).join('')+'</div>';
const selected=el=>Array.from(el.querySelectorAll('.checks input:checked'),x=>+x.value);
function task(i,day){
 let old=state.tasks[i],t=old||{day,unit:'Check',target:1,minutes:30,value:0,actual:0},fixed=old&&locked(old);
 modal(old?'Update task':'Add task',activityFields(t,fixed)+pair(input('Date','day',t.day,'date',fixed?'readonly':'required'),num('Planned minutes','minutes',t.minutes))+
 (fixed?'<p>Recorded target · '+t.target+' '+t.unit+'</p>':pair(select('Measure','unit',units,t.unit),num('Target','target',t.target,0.001,'any')))+
 (old?pair(t.unit==='Check'?select('Progress','value',['Pending','Complete'],t.value?'Complete':'Pending'):num('Recorded '+t.unit.toLowerCase(),'value',t.value,0,'any'),num('Logged minutes','actual',t.actual))+select('Task status','skip',['Active','Rest'],t.skip?'Rest':'Active')+B('delete:tasks,'+i,'Delete task','danger'):
 select('Repeat','repeat',['Once','Selected weekdays'])+'<div id="repeat" hidden>'+input('Through','end',days(day).at(-1),'date','')+checks()+'</div>')+
 area('Add a note (optional)','body'),f=>{
 const rule={name:f.name.trim(),cat:f.cat.trim(),target:fixed?t.target:f.unit==='Check'?1:+f.target,unit:fixed?t.unit:f.unit,minutes:+f.minutes,on:f.repeat==='Selected weekdays'?selected(dlg):every};
 if(!rule.name||!rule.cat)return alert('Enter an activity and category.');
 if(state.rest.includes(f.day)&&f.repeat!=='Selected weekdays')return alert('Remove the rest day first.');
 if(old&&state.tasks.some(x=>x!==old&&same(x.name,rule.name)&&x.day===f.day))return alert('Already scheduled on that date.');
 let dates=f.repeat==='Selected weekdays'?span(f.day,f.end):[f.day];
 if(!dates.length||dates.at(-1)!==(f.repeat==='Selected weekdays'?f.end:f.day)||!rule.on.length)return alert('Choose weekdays and a valid range of up to 3,660 days.');
 const value=rule.unit==='Check'?+(f.value==='Complete'):+f.value,actual=+f.actual;
 if(old&&f.skip==='Rest'&&(value||actual||fixed))return alert('Recorded work cannot be set to rest.');
 if(old&&fixed&&(value<t.value||actual<t.actual)&&!confirm('Reduce recorded progress or time?'))return;
 commit(()=>{
 remember(rule);
 if(old)Object.assign(t,rule,{day:f.day,value,actual,skip:f.skip==='Rest'});
 else{let count=add(state,dates,[rule]);if(!count)throw Error('No new dates. Check duplicates, weekdays and rest days.');toast(count+' tasks added')}
 if(f.body.trim())state.notes.unshift({link:'Activity · '+rule.name,day:f.day,body:f.body});
 cursor=f.day
 })
 },old?'Save changes':'Add task');
 wireName();
 if(!fixed){
 let u=$('[name=unit]'),target=$('[name=target]');
 (u.onchange=()=>{target.readOnly=u.value==='Check';if(target.readOnly)target.value=1})();
 if(old)u.onchange=()=>{
 target.readOnly=u.value==='Check';if(target.readOnly)target.value=1;
 $('[name=value]').parentElement.outerHTML=u.value==='Check'?select('Progress','value',['Pending','Complete']):num('Recorded '+u.value.toLowerCase(),'value',0,0,'any')
 };
 }
 if(!old)$('[name=repeat]').onchange=ev=>{$('#repeat').hidden=ev.target.value==='Once';$('[name=end]').value=days($('[name=day]').value||day).at(-1)}
}
function generate(template,mo=month(cursor)){
 let rules=template?.rules||[],list=[...state.activities];
 rules.forEach(r=>{if(!list.some(a=>same(a.name,r.name)))list.push(r)});
 modal('Plan month',input('Month','month',mo,'month')+(state.templates.length?'<div class="row wrap">'+state.templates.map((t,i)=>B('load:'+i,e(t.title),'soft')+icon('delete:templates,'+i,'close','Delete template '+t.title)).join('')+'</div>':'')+
 '<p>Select activities and customize their weekdays. Existing tasks and rest days are skipped.</p>'+
 list.map((a,i)=>{
 let r=rules.find(x=>same(x.name,a.name));
 return `<div class="rule"><label class="row"><input class="pick" type="checkbox" ${r?'checked':''}>${e(a.name)}<small>${e(a.cat)}</small></label><div class="config">${checks(r?.on||every.slice(0,5))}${pair(num('Minutes','m'+i,r?.minutes??30),select('Measure','u'+i,units,r?.unit))}${num('Target (checks use 1)','t'+i,r?.target||1,.001,'any')}</div></div>`
 }).join('')+B('activities','Manage activities','link','edit')+input('Save as reusable template (optional)','title',template?.title||'','text','')+'<p id="summary"></p>',f=>{
 let rules=readRules(),title=f.title.trim(),start=f.month+'-01';
 if(!validDate(start)||!rules.length||rules.some(x=>!x.on.length))return alert('Choose a month, activities and weekdays.');
 let existing=state.templates.find(t=>same(t.title,title));
 if(existing&&JSON.stringify(existing.rules)!==JSON.stringify(rules)&&!confirm('Replace this template?'))return;
 commit(()=>{
 let count=add(state,days(start),rules);
 if(title){if(existing)existing.rules=rules;else state.templates.push({title,rules})}
 cursor=start;tab='Schedule';mode='Month';toast(count+' new tasks added')
 })
 },'Generate schedule');
 function readRules(){return all('.rule').flatMap((el,i)=>el.querySelector('.pick').checked?[{name:list[i].name,cat:list[i].cat,minutes:+$('[name=m'+i+']').value,unit:$('[name=u'+i+']').value,target:$('[name=u'+i+']').value==='Check'?1:+$('[name=t'+i+']').value,on:selected(el)}]:[])}
 function preview(){
 all('.rule').forEach(el=>{let enabled=el.querySelector('.pick').checked;el.querySelector('.config').hidden=!enabled;el.querySelectorAll('.config input,.config select').forEach(x=>x.disabled=!enabled)});
 let start=$('[name=month]').value+'-01';if(!validDate(start))return;
 let copy=clone(state),ds=days(start),count=add(copy,ds,readRules()),over=ds.filter(d=>copy.tasks.filter(t=>t.day===d&&!off(copy,t)).reduce((a,t)=>a+t.minutes,0)>state.budget).length;
 $('#summary').textContent=count+' new tasks · '+over+' days over budget'
 }
 $('form').oninput=preview;preview()
}
function activities(i){
 let a=state.activities[i];
 modal('Activities',activityFields(a)+B('generate','Plan month','link','Schedule')+'<p>Changes apply to new plans. Existing tasks and saved templates keep their original details.</p>'+state.activities.map((x,j)=>'<div class="split">'+B('activities:'+j,e(x.name)+' · '+e(x.cat),'link')+icon('delete:activities,'+j,'close','Remove '+x.name)+'</div>').join(''),f=>{
 if(state.activities.some(x=>x!==a&&same(x.name,f.name)))return alert('Activity already exists.');
 commit(()=>{let item={name:f.name.trim(),cat:f.cat.trim()};if(a)Object.assign(a,item);else state.activities.push(item)});activities()
 },a?'Save activity':'Create activity');wireName()
}
function rangeForm(rest){
 let names=[...new Set(state.tasks.map(t=>t.name))];
 modal(rest?'Rest days & vacation':'Bulk edit',pair(input('From','start',cursor,'date'),input('Through','end',rest?cursor:days(cursor).at(-1),'date'))+
 (rest?select('Action','action',['Mark rest','Remove rest'])+'<p>Days with recorded work are protected.</p>':select('Activity','name',['All activities',...names])+select('Action','action',['Move by days','Set planned minutes','Delete pending'])+num('Days (+/−) or minutes','n',1,-3650)+'<p>Only pending tasks without recorded time are affected.</p>'),f=>{
 let dates=span(f.start,f.end);if(dates.at(-1)!==f.end)return alert('Choose a valid range up to 3,660 days.');
 if(rest){
 let allowed=dates.filter(d=>!rows(d).some(locked));
 if(!confirm(f.action+' on '+allowed.length+' days? '+(dates.length-allowed.length)+' protected.'))return;
 commit(()=>state.rest=f.action==='Mark rest'?[...new Set([...state.rest,...allowed])]:state.rest.filter(d=>!dates.includes(d)));return
 }
 let list=state.tasks.filter(t=>dates.includes(t.day)&&(f.name==='All activities'||same(f.name,t.name))&&!locked(t)&&!off(state,t));
 if(!list.length)return alert('No eligible tasks.');
 if(!confirm(f.action+' for '+list.length+' tasks?'))return;
 commit(()=>{
 if(f.action==='Delete pending')state.tasks=state.tasks.filter(t=>!list.includes(t));
 else if(f.action==='Set planned minutes'){if(+f.n<0)throw Error('Minutes must be positive or zero.');list.forEach(t=>t.minutes=+f.n)}
 else{list.forEach(t=>{t.day=shift(t.day,+f.n);if(state.rest.includes(t.day))throw Error('Move overlaps rest days.')});if(new Set(state.tasks.map(t=>t.day+key(t.name))).size!==state.tasks.length)throw Error('Move would create duplicates.')}
 })
 })
}
function editGoal(i){
 let g=state.goals[i],items=[...state.activities,...state.tasks];
 const names=[...new Set(items.map(t=>t.name).concat(g?.name||'').filter(Boolean))];
 modal(g?'Edit goal':'New goal',input('Goal','title',g?.title)+input('Target date','day',g?.day||days(today).at(-1),'date')+
 select('Progress source','name',['Milestones only',...names],g?.name)+
 '<div id="measure">'+pair(select('Measure','unit',units,g?.unit),num('Total target','target',g?.target||1,.001,'any'))+'<p>Counts all recorded units for this activity through today, including past work. Milestones are separate.</p></div>'+
 area('Milestones · one per line','steps',g?.steps.map(m=>m.title).join('\n'))+area('Add a note (optional)','body')+(g?B('delete:goals,'+i,'Delete goal','danger'):''),f=>{
 let name=f.name==='Milestones only'?'':f.name;
 let steps=[...new Set(f.steps.split('\n').map(x=>x.trim()).filter(Boolean))].map(title=>({title,done:g?.steps.find(m=>m.title===title)?.done||false}));
 if(!name&&!steps.length)return alert('Add milestones or link an activity.');
 if(g?.steps.some(m=>!steps.some(s=>m.title===s.title))&&!confirm('Remove changed or deleted milestones?'))return;
 commit(()=>{
 let item={title:f.title.trim(),day:f.day,name,unit:name?f.unit:'',target:+f.target,steps};
 if(g)Object.assign(g,item);else state.goals.push(item);
 if(f.body.trim())state.notes.unshift({day:today,body:f.body,link:'Goal · '+item.title})
 })
 });
 let source=$('[name=name]');(source.onchange=()=>$('#measure').hidden=source.selectedIndex===0)()
}
function note(i,link){
 let n=state.notes[i];let choices=['Quick note','Daily note',...new Set([...state.activities,...state.tasks].map(a=>'Activity · '+a.name)),...state.goals.map(g=>'Goal · '+g.title)];
 if(n&&!choices.includes(n.link))choices.push(n.link);
 modal(n?'Edit note':'New note',select('Attach to','link',choices,n?.link||link)+input('Date','day',n?.day||today,'date')+area('Note','body',n?.body,'required')+(n?B('delete:notes,'+i,'Delete note','danger'):''),f=>commit(()=>{filter='';if(n)Object.assign(n,f);else state.notes.unshift(f)}))
}
function download(csv,source=state){
 let esc=x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
 let data=csv?[['Date','Activity','Category','Measure','Target','Progress','Planned minutes','Logged minutes','Status'],...state.tasks.map(t=>[t.day,t.name,t.cat,t.unit,t.target,t.value,t.minutes,t.actual,status(state,t)])].map(row=>row.map(esc).join(',')).join('\r\n'):JSON.stringify(source,null,2);
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:csv?'text/csv':'application/json'}));a.download=(source===state?'ATLAS-':'ATLAS-cloud-')+today+(csv?'.csv':'.json');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function dataPanel(){
 modal('Data & backup','<p>'+saveStatus+' · '+state.tasks.length+' tasks. Back up before clearing storage.</p>'+B('sync','Device sync · '+e(cloudLabel),'soft','sync')+B('json','Download JSON backup','primary','db')+B('csv','Export tasks as CSV','soft')+input('Restore ATLAS JSON backup','backup','','file','accept=".json"')+B('activities','Manage activities','link')+B('budget','Daily budget','link'));
 $('[name=backup]').onchange=async ev=>{
 try{let next=validate(JSON.parse(await ev.target.files[0].text()));if(confirm('Replace this workspace with '+next.tasks.length+' tasks, '+next.goals.length+' goals and '+next.notes.length+' notes?'))commit(()=>state=next,'Backup restored')}
 catch{alert('Invalid or incompatible backup. Nothing changed.')}
 }
}
document.addEventListener('click',ev=>{
 let btn=ev.target.closest('[data-act]');if(!btn)return;
 let [a,arg]=btn.dataset.act.split(':'),i=Number(arg),t=state.tasks[i];
 if(tabs.includes(a)){tab=a;cursor=today;mode='Month';filter='';window.scrollTo(0,0);render();return}
 if(['Month','Week','Day'].includes(a)){mode=a;render();return}
 switch(a){
 case 'close':dlg.close();break;
 case 'theme':document.body.classList.toggle('dark');render();try{localStorage.setItem('atlas-theme',document.body.className)}catch{}break;
 case 'undo':if(historyStack.length&&confirm('Undo the last change?')){state=historyStack.pop();save();render();toast('Change undone')}break;
 case 'day':cursor=arg;mode='Day';tab='Schedule';render();break;
 case 'today':cursor=today;render();break;
 case 'prev':case 'next':{
 let n=a==='prev'?-1:1;if(mode==='Month'||tab==='Tracker'){let d=date(first(cursor));d.setMonth(d.getMonth()+n);cursor=iso(d)}else cursor=shift(cursor,n*(mode==='Day'?1:7));render();break}
 case 'new':task(-1,arg||(tab==='Dashboard'?today:cursor));break;
 case 'task':task(i);break;
 case 'toggle':if(state.rest.includes(t.day)){toast('Use Schedule → Rest days to remove this rest day.');break}if(t.skip){task(i);break}if(t.value>=t.target&&!confirm('Reopen this task and reset its progress? Logged time stays.'))break;
 commit(()=>t.value=t.value>=t.target?0:t.target);break;
 case 'generate':generate(undefined,month(tab==='Dashboard'?today:cursor));break;
 case 'load':generate(state.templates[i],$('[name=month]').value);break;
 case 'activities':activities(i);break;
 case 'rest':case 'bulk':rangeForm(a==='rest');break;
 case 'budget':modal('Daily budget',num('Available minutes per day','budget',state.budget),f=>commit(()=>state.budget=+f.budget));break;
 case 'goal':editGoal(i);break;
 case 'step':{let [x,y]=arg.split(','),m=state.goals[x].steps[y];if(!m.done||confirm('Reopen this milestone?'))commit(()=>m.done=!m.done);break}
 case 'gn':note(-1,'Goal · '+state.goals[i].title);break;
 case 'note':note(i);break;
 case 'sync':case 'syncNow':case 'cloudBackup':case 'useCloud':case 'useLocal':case 'disconnect':syncAction(a);break;
 case 'data':dataPanel();break;
 case 'json':case 'csv':download(a==='csv');break;
 case 'delete':{let [k,j]=arg.split(',');if(confirm('Delete this item?'))commit(()=>state[k].splice(+j,1));break}
 }
});
try{if(localStorage.getItem('atlas-theme')==='dark')document.body.className='dark'}catch{}
try{start()}catch{unavailable()}
setInterval(()=>{let d=iso(new Date());if(d!==today&&!dlg.open){today=d;render()}},30000);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>toast('Offline cache unavailable'));
