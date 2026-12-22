import {stay,settings,schedule,dayColor,clock} from './days.js';
import {dayName,dayHeading,durationText,mins,dayBar,daysDialog,groupHtml,visitDialog,timeBadge,assumptions} from './day-ui.js';
import {icon,esc,span,btn,$,$$,mobile} from './icons.js?v=days2';
import {tr,lang,setLang,applyStatic,kindName,sampleName} from './i18n.js';
import {atlas} from './atlas.js?v=days2';
import samples from './examples.js';
import {plan,photon,parsePlace,geoDistance,extended,usStreet,lookupPin,getJSON,decode} from './network.js?v=days2';
const $body=document.body, goals={duration:tr('时间优先','Fastest'),distance:tr('距离优先','Shortest'),manual:tr('当前顺序','As listed')};
const clone=ob=>JSON.parse(JSON.stringify(ob));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const key='wayfold-trips-1';
function readState(){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
const state=readState();
state.trips??=[];state.units??='km';
// Editable examples have hand-set dwell times, not live POI estimates.
const dwell={sf:[60,30,30,60,45,25],phl:[120,90,20,60,30,45],az2:[0,90,60,180,120,60,240,180]};
const fromSample=d=>{const {matrix,...row}=d;const copy=clone(row);
  copy.stops.forEach((p,i)=>{p.stay=dwell[d.id]?.[i];});
  // The example includes the full drive back to Phoenix on day five.
  if(d.id==='az2')copy.days={count:5,start:480,finish:990};
  return {...copy,name:sampleName(row.name),demo:true};};
let current=state.trips.find(t=>t.id===state.active)||fromSample(samples.find(t=>t.id===state.active)||samples[0]);
let previous=null,task=null,editing=null,picking=null,dialogAction=null,menuAction=null,toastTimer,toastFn,priorFocus,drag,handleY;
let mapPin=null,userPanned=false;
let activePlan=null, focusedDay=0;
const folded=new Set();
function resetDays(){folded.clear();focusedDay=0;}
function adjust(change) {
  hideDialog();resetDays();
  mutate(change,false,false);
  // Re-split an existing itinerary immediately. The primary button can then
  // search a different order. A new day pin may require that search now.
  if(current.road&&(!activePlan || (activePlan.overflow && settings(current).count!==1)) && current.goal!=='manual')run(true);
  else if(current.road&&!activePlan)toast(tr('当前顺序无法满足分天要求，请修改约束或选择时间优先。','The current order conflicts with the constraints. Edit them or choose Fastest.'),tr('撤销','Undo'),undo,true);
}
function applySplit(count){
  if(!activePlan?.overflow||activePlan.days.length!==1||count<2)return;
  resetDays();
  mutate(t=>{t.days={...settings(t),count};},false,false);
  toast(tr('已按当前路线分成 '+count+' 天','Split into '+count+' days in the current order'),tr('撤销','Undo'),undo);
}
function visit(i){visitDialog(current,i,dialog,adjust);}
function showDay(d){
  if(!activePlan)return;
  focusedDay=focusedDay===d?0:d;
  $$('[data-act="viewDay"]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.i===focusedDay));
  if(mobile()&&$body.classList.contains('expanded'))setSheet('default',false);
  setTimeout(()=>viewer.fit(focusedDay),mobile()?245:0);
}
function dailyRows(t,plan){
  return plan.days.map(b=>{
    let rows=t.stops.slice(b.from,b.to).map((p,i)=>row(p,i+b.from)).join('');
    if(t.loop && b.to===t.stops.length)rows+=row(t.stops[0],b.to,true);
    return groupHtml(b,rows,folded.has(b.d));
  }).join('');
}


const formatCoord=p=>p.lat.toFixed(6)+', '+p.lon.toFixed(6);
const dist=meters=>{
  const miles=state.units==='mi';
  const n=meters/(miles?1609.344:1000);
  if(n<.1)return Math.round(miles?meters*3.28084:meters)+(miles?' ft':' m');
  return n.toLocaleString('en-US',{maximumFractionDigits:1})+' '+(miles?'mi':'km');
};
const time=s=>{
  const m=Math.max(1,Math.round(s/60)),h=Math.floor(m/60);
  return (h?h+tr(' 小时',' h'):'')+(m%60?(h?' ':'')+m%60+tr(' 分钟',' min'):'');
};
const total=road=>road.legs.reduce((a,b)=>({distance:a.distance+b.distance,duration:a.duration+b.duration}),{distance:0,duration:0});
const summary=t=>[t.mode==='car'?tr('自驾','Drive'):tr('步行','Walk'),t.stops.length+tr(' 个地点',' stops'),...(t.road?[dist(total(t.road).distance),time(total(t.road).duration)]:[])].join(' · ');
function toast(message,label,fn,long=false){
  $('#toast').innerHTML='<span>'+esc(message)+'</span>'+(label?'<button data-act="toast">'+esc(label)+'</button>':'');
  $('#toast').hidden=false;toastFn=fn;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,long||label?5700:2800);
}
function persist(){
  state.active=current.id;
  if(!current.demo) {
    current.modified=Date.now();
    state.trips=[current,...state.trips.filter(t=>t.id!==current.id)];
  }
  try{localStorage.setItem(key,JSON.stringify(state));}
  catch{
    try{localStorage.setItem(key,JSON.stringify({...state,trips:state.trips.map((t,i)=>i>1?{...t,road:null}:t)}));toast(tr('本机存储空间不足，较早路线仅保存地点。','Storage is full. Older routes keep only their stops.'));}
    catch{toast(tr('当前浏览器无法保存行程，请在离开前导出。','This browser can\'t save routes. Export before you leave.'),null,null,true);}
  }
}
function backup(){
  $('#toast').hidden=true;
  previous=clone(current);
  if(current.demo)current={...current,id:uid(),demo:false};
}
function hideMenu(){$('#popover').hidden=true;menuAction=null;}
function hideDialog(){mapPin?.remove();mapPin=null;$('#shade').hidden=true;dialogAction=null;priorFocus?.focus?.({preventScroll:true});priorFocus=null;}
function showMenu(anchor,html,handler){
  const pop=$('#popover');
  const a=anchor.getBoundingClientRect();
  pop.innerHTML=html;pop.hidden=false;menuAction=handler;
  let left=a.right-pop.offsetWidth,top=a.bottom+6;
  if(top+pop.offsetHeight>innerHeight-10)top=a.top-pop.offsetHeight-6;
  if(anchor.classList.contains('pin')){
    left=a.left+a.width/2-pop.offsetWidth/2;
    top=a.top-pop.offsetHeight-8;
    if(top<10)top=a.bottom+8;
    if(mobile() && top+pop.offsetHeight>$('#panel').getBoundingClientRect().top)top=10;
    if(!mobile())left=Math.max($('#panel').getBoundingClientRect().right+4,left);
  }
  pop.style.left=Math.max(10,Math.min(innerWidth-10-pop.offsetWidth,left))+'px';
  pop.style.top=Math.max(10,Math.min(innerHeight-10-pop.offsetHeight,top))+'px';
}
function dialog(title,html,handler){
  if($('#shade').hidden)priorFocus=document.activeElement;
  hideMenu();$('#shade').hidden=false;
  const d=$('#dialog');
  d.innerHTML='<div class="dialoghead"><h2 id="dialog-title">'+esc(title)+'</h2><button class="iconbtn" data-act="close" aria-label="'+tr('关闭','Close')+'">'+icon('x',18)+'</button></div>'+html;
  dialogAction=handler;d.scrollTop=0;
  const field=$('.day-form',d)&&mobile()?null:$('input',d);
  (field||$('button',d))?.focus({preventScroll:true});
}
function promptText(title,value,cb,placeholder='',info=''){
  dialog(title,info+'<input class="box" id="edittext" maxlength="120" placeholder="'+esc(placeholder)+'" aria-label="'+esc(title)+'" value="'+esc(value)+'"><div class="dialog-actions"><button data-act="close" class="secondary">'+tr('取消','Cancel')+'</button><button class="cta" data-act="submit">'+tr('确定','OK')+'</button></div>',a=>{
    if(a==='submit'){let v=$('#edittext').value.trim();if(!v){$('#edittext').focus();return;}hideDialog();cb(v);}
  });
  $('#edittext').select();
}
function clearTask(){task?.abort();task=null;}
function mutate(fun,invalidate=true,focus=true){
  endPick();clearTask();hideMenu();backup();fun(current);
  if(invalidate){current.road=null;resetDays();}
  persist();render(focus);
}
function undo(){
  resetDays();
  if(!previous)return;
  clearTask();
  const old=current;current=previous;previous=null;
  if(current.demo && !old.demo)state.trips=state.trips.filter(t=>t.id!==old.id);
  persist();render();
}
function activate(t){
  resetDays();
  $('#toast').hidden=true;
  clearTask();endSearch();endPick();hideMenu();hideDialog();previous=null;current=t;
  $('#itinerary').scrollTop=0;
  persist();setSheet('default');render();
}
function newTrip(){
  const empty=state.trips.find(t=>!t.stops.length && t.name===tr('新路线','New route'));
  activate(empty||{id:uid(),name:tr('新路线','New route'),stops:[],mode:current.mode,loop:false,road:null,goal:'duration'});
  openSearch('add');
}
function step(i,stopCount,loop){
  const start=i===0,end=i===(loop?stopCount:stopCount-1);
  return '<span class="step '+(start?'start':end?'end':'')+'">'+(start?'<span class="origin"></span>':end?icon('flag',14):i)+'</span>';
}
const rowRole=i=>i===0?tr('起点','Start'):i===current.stops.length-1&&!current.loop?tr('终点','End'):tr('途经点 ','Stop ')+i;
function row(p,i,back=false){
  const label=back?tr('返回起点','Back to start'):rowRole(i);
  const inner=back?span(p.name,tr('回到起点','Return to start')):span(p.name,p.sub);
  return '<div class="row" data-id="'+i+'">'+step(i,current.stops.length,current.loop)+'<div class="field"><button class="editstop" title="'+esc(label+' · '+p.name+' · '+p.sub)+'" aria-label="'+esc(label+' '+p.name+tr('，更换地点',', change place'))+'" data-act="edit" data-i="'+(back?0:i)+'">'+inner+'</button>'+
    (back?'':timeBadge(p,i))+
    (back?'<button data-act="loop" class="iconbtn" aria-label="'+tr('取消返回起点','Don\'t return to start')+'">'+icon('x',17)+'</button>':'<button data-act="place" class="mini" data-i="'+i+'" aria-label="'+esc(p.name)+tr(' 选项',' options')+'" title="'+tr('设为起终点、移除或更改地点','Set as start or end, remove, or change')+'">'+icon('dots',16)+'</button><button data-act="grip" data-i="'+i+'" class="grip mini" aria-label="'+tr('拖动排序或用上下键调整','Drag to reorder, or use the arrow keys')+'" title="'+tr('拖动排序','Drag to reorder')+'">'+icon('grip',17)+'</button>')+'</div></div>';
}
function placeholder(first){
  return '<div class="row empty">'+step(first?0:1,2,false)+'<div class="field"><button class="editstop" data-act="'+(first?'add':'inputEnd')+'">'+(first?tr('输入起点','Enter a start'):tr('输入终点','Enter an end'))+'</button><button data-act="pick" class="iconbtn" title="'+tr('地图选点','Pick on map')+'" aria-label="'+tr('地图选点','Pick on map')+'">'+icon('pin',18)+'</button></div></div>';
}
function planButton(message){
  const el=$('#plan');
  el.disabled=false;
  el.innerHTML=message?'<i class="spin"></i>'+esc(message)+'<small>'+tr('取消','Cancel')+'</small>':icon('route',21)+(current.goal==='manual'?tr('按当前顺序规划','Plan in this order'):tr('自动规划路线','Plan route'));
  el.setAttribute('aria-busy',String(!!message));
}
function render(focus=true){
  const {stops,mode,goal,loop,road,name}=current;
  $('#name').innerHTML='<span>'+esc(name)+'</span>'+icon('edit',16);
  $('#name').title=tr('重命名路线','Rename route');
  $$('.segment button').forEach(b=>{b.classList.toggle('selected',b.dataset.act===mode);b.setAttribute('aria-pressed',String(b.dataset.act===mode));});
  $('#goal').innerHTML=icon('sliders',16)+goals[goal]+icon('down',14);
  $('#loop').setAttribute('aria-checked',loop);
  $('#count').textContent=stops.length;
  activePlan=schedule(current);
  focusedDay=0;
  const grouped=activePlan?.days.length>1;
  const bar=dayBar(current,activePlan);
  $('#dayBar').innerHTML=bar;
  $('#dayBar').hidden=!bar;
  $('#stops').innerHTML=grouped?dailyRows(current,activePlan):stops.map((p,i)=>row(p,i)).join('')+(!stops.length?placeholder(true):'')+(loop&&stops.length?row(stops[0],stops.length,true):stops.length<2?placeholder(false):'');
  $$('#stops .row').forEach(el=>{
    let idx=Number(el.dataset.id);if(idx===stops.length)idx=0;
    el.addEventListener('mouseenter',()=>viewer.flash(idx,true));
    el.addEventListener('mouseleave',()=>viewer.flash(idx,false));
  });
  $('#summary').innerHTML='';
  if(road){
    const totals=total(road);
    const bold=s=>s.replace(/([\d,.]+)/g,'<b>$1</b>');
    $('#summary').innerHTML='<div class="brief">'+icon('route',18)+'<span>'+bold(dist(totals.distance))+'</span></div><div class="brief">'+icon(mode==='car'?'car':'walk',17)+'<span>'+(road.estimated?'≈ ':'')+bold(time(totals.duration))+'</span></div><button data-act="details">'+tr('详情','Details')+icon('right',15)+'</button>';
  }
  $('#share').disabled=stops.length<2;
  $('#quickAdd').disabled=stops.length>=50;$('#add').disabled=stops.length>=50;
  planButton();viewer.render(current,focus,state.units,grouped?activePlan:null);
  $('#summary').title=tr('仅路程和交通时间，分天标题含停留','Travel only. Day totals include visits.');
}
async function run(keepBackup=false){
  $('#toast').hidden=true;endPick();
  if(task){clearTask();planButton();toast(tr('已取消规划','Planning canceled'));return;}
  if(current.stops.length<2){openSearch('add');return;}
  hideMenu();const controller=task=new AbortController();
  const progress=message=>{if(task===controller)planButton(message);};
  try{
    const t0=Date.now();
    progress(tr('正在计算路线…','Calculating route…'));
    const result=await plan(current,controller.signal,progress);
    if(Date.now()-t0<300)await new Promise(r=>setTimeout(r,300));
    if(task!==controller)return;
    const reordered=result.stops.some((s,i)=>s!==current.stops[i]);
    if(reordered && keepBackup!==true)backup();
    resetDays();
    Object.assign(current,result);
    $('#itinerary').scrollTop=0;persist();setSheet('default');render();
    const far=result.road.snaps.findIndex(d=>d>(current.mode==='car'?200:90));
    if(activePlan?.overflow && activePlan.days.length>1)toast(tr('有行程超出最晚结束时间，详见每日安排。','One or more days run late. Check the daily schedule.'),tr('详情','Details'),details,true);
    else if(result.road.estimated)toast(tr('路网轨迹暂不可用，仅显示站间时间估算。','Geometry unavailable. Showing road time estimates only.'),tr('重试','Retry'),()=>run(),true);
    else if(far!==-1)toast(tr('「','“')+(current.stops[far]||current.stops[0]).name+tr('」距可通行道路约 ','” is about ')+dist(result.road.snaps[far])+tr('，请核对入口。',' from a drivable road. Check the entrance.'),tr('详情','Details'),details,true);
    else if(reordered)toast(tr('已优化 ','Reordered ')+current.stops.length+tr(' 个地点的顺序',' stops'),tr('撤销','Undo'),undo);
    else toast(current.goal==='manual'?tr('已按当前顺序规划','Planned in this order'):result.road.exact===false?tr('已生成推荐顺序','Suggested order ready'):current.stops.length<4?tr('已生成路线','Route ready'):tr('已按原顺序规划','Route ready. Kept the original order.'));
  }catch(e){
    if(task!==controller)return;
    const canUndo=keepBackup===true && previous;
    toast(e.message||tr('路线服务暂时不可用，请重试。','The routing service is unavailable. Please retry.'),canUndo?tr('撤销','Undo'):tr('重试','Retry'),canUndo?undo:run,true);
  }finally{if(task===controller){task=null;planButton();}}
}
function setSheet(type,refit=true){
  $body.classList.toggle('expanded',type==='expanded'&&mobile());
  $body.classList.toggle('collapsed',type==='collapsed'&&mobile());
  if(refit&&mobile())setTimeout(()=>{if($body.classList.contains('expanded'))viewer.redraw();else viewer.fit();},235);
}
function focusStop(i){
  if(mobile())setSheet('collapsed',false);
  setTimeout(()=>{const p=current.stops[i];if(p){viewer.center(p);viewer.flash(i,true);setTimeout(()=>viewer.flash(i,false),1500);}},mobile()?235:0);
}
applyStatic();
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));

const viewer=atlas({
  isExample:()=>current.stops.length>0 && current.stops.every(p=>samples[0].stops.some(q=>p.lat===q.lat&&p.lon===q.lon)),
  fail:failed=>toast(failed?tr('未能加载地图。请检查网络后重试。','Couldn\'t load the map. Check your connection and retry.'):tr('已切换到标准街道图层','Switched to the standard street map')),
  marker:(i,node)=>picking?usePoint(current.stops[i],picking):pointMenu(i,node,true),
  click:p=>{hideMenu();if(picking)pickPoint(p);},
  pick:p=>{if(!picking)startPick(editing||undefined);if(picking)pickPoint(p);},
  close:hideMenu
});
render();
viewer.map.on('dragend',()=>{userPanned=true;});
function moreStops(){
  const list=$('#itinerary');
  const overflow=$('#stops').offsetHeight+76>list.clientHeight;
  $('#quickAdd').hidden=!overflow||current.stops.length===0;
}
let addFrame;
const listObserver=new ResizeObserver(()=>{
  cancelAnimationFrame(addFrame);
  addFrame=requestAnimationFrame(moreStops);
});
listObserver.observe($('#itinerary'));
listObserver.observe($('#stops'));

let queryTimer,queryController;
const valid=q=>q && q.lat<=85.05 && q.lat>=-85.05 && q.lon>=-180 && q.lon<=180;
const dedup=list=>{
  const a=[];for(const p of list)if(valid(p)&&!a.some(q=>q.name.toLowerCase()===p.name.toLowerCase()&&((q.sub===p.sub&&q.kind===p.kind&&geoDistance(p,q)<800)||geoDistance(p,q)<60)))a.push(p);
  return a;
};
function localResults(query){
  const all=[...state.trips,...samples].flatMap(t=>t.stops);
  return dedup(all.filter(p=>(p.name+' '+(p.alias||'')+' '+p.sub).toLowerCase().includes(query.toLowerCase()))).slice(0,6);
}
function endSearch(){
  clearTimeout(queryTimer);queryController?.abort();editing=null;$('#search').hidden=true;$('#search').innerHTML='';$body.classList.remove('searching');
}
function openSearch(index,batch=null){
  $('#toast').hidden=true;
  if(index==='add' && current.stops.length>=50){toast(tr('一条路线最多添加 50 个地点','A route can have up to 50 places'));return;}
  hideMenu();clearTask();planButton();endPick();endSearch();
  const adding=index==='add'||index==='firstEnd'||index==='firstStart',n=current.stops.length;
  const insert=adding && n>=2&&!current.loop;
  const title=batch&&n>0?tr('确认下一个地点','Confirm the next place'):index==='firstEnd'?tr('选择终点','Choose the end'):index==='firstStart'?tr('选择起点','Choose the start'):adding?(n===0?tr('选择起点','Choose the start'):n===1&&!current.loop?tr('选择终点','Choose the end'):tr('添加地点','Add a place')):tr('更换','Change ')+rowRole(index);
  editing={index,hits:[],asEnd:batch?.asEnd||false,batch};
  $body.classList.add('searching');$('#search').hidden=false;
  $('#search').innerHTML='<div class="subhead"><h2>'+title+'</h2><button data-act="endSearch" class="iconbtn" aria-label="'+tr('关闭搜索','Close search')+'">'+icon('x')+'</button></div>'+
    '<div class="searchbox">'+icon('search',19)+'<input autocomplete="off" enterkeyhint="search" id="query" placeholder="'+tr('输入地点、详细地址或经纬度','Place, address, or coordinates')+'" aria-label="'+tr('搜索地点或地址','Search for a place or address')+'"><button data-act="clearQ" class="iconbtn" aria-label="'+tr('清空搜索','Clear search')+'" hidden>'+icon('x',17)+'</button></div>'+
    (batch?'<div class="batch"><span>'+tr('逐条确认 · ','Confirm one by one · ')+(batch.i+1)+' / '+batch.list.length+'</span><button data-act="skip">'+tr('跳过这条','Skip')+'</button></div>':'')+
    (insert&&!batch?'<div class="addtype segment"><button data-act="asMid" class="selected">'+tr('添加途经点','Add as a stop')+'</button><button data-act="asEnd">'+tr('设为新终点','Set as new end')+'</button></div>':'')+
    '<div id="censusBox" hidden><button data-act="census" class="morelink">'+icon('map',16)+tr('用美国人口普查局核对门牌','Check the address with the U.S. Census')+'</button></div><div class="quick"><button data-act="searchPick" class="searchbtn">'+icon('pinplus',18)+tr('地图选点','Pick on map')+'</button><button data-act="myPlace" class="searchbtn">'+icon('locate',18)+tr('我的位置','My location')+'</button></div><div id="results" aria-live="polite"></div>';
  const input=$('#query');input.focus({preventScroll:true});
  if(batch){input.value=batch.list[batch.i];input.select();}
  input.addEventListener('paste',e=>{
    if(index!=='add')return;
    const items=e.clipboardData?.getData('text/plain')?.split(/[\r\n]+/).map(s=>s.trim().replace(/^([-*•]\s+|\d{1,2}[.、)]\s+)/,'')).filter(Boolean);
    if(!items || items.length<2)return;
    e.preventDefault();
    if(items.length+n>50){toast(tr('本条路线还可以添加 ','This route can take ')+(50-n)+tr(' 个地点，请缩短清单。',' more places. Shorten the list.'));return;}
    openSearch('add',{list:items,i:0,asEnd:editing.asEnd||n<2||current.loop});
  });
  input.addEventListener('input',e=>{if(!e.isComposing)queryChanged();});
  input.addEventListener('compositionend',()=>queryChanged());
  input.addEventListener('keydown',ev=>{
    if(ev.isComposing)return;
    if(ev.key==='Enter'){ev.preventDefault();if(editing.hits.length===1 && parsePlace(input.value))usePoint(editing.hits[0],editing);else queryChanged(true);}
    if(ev.key==='ArrowDown')$('#results button')?.focus();
  });
  queryChanged();
}
function showResults(hits,caption,tail='',empty=''){
  if(!editing)return;
  editing.hits=hits.slice(0,15);
  $('#results').innerHTML=(caption?'<h3>'+esc(caption)+'</h3>':'')+editing.hits.map((p,i)=>'<button class="menurow" data-act="hit" data-i="'+i+'">'+icon('pin',18)+span(p.name,p.sub)+'<span class="kind">'+esc(kindName(p.kind||''))+'</span></button>').join('')+
    (hits.length?'':empty)+tail;
}
const searchMore='<button data-act="extend" class="morelink">'+icon('search',16)+tr('查找更多城市和地标','Find more cities and landmarks')+'</button>';
function queryChanged(fast=false){
  if(!editing)return;
  const input=$('#query'),q=input.value.trim();
  $('[data-act="clearQ"]').hidden=!q;
  $('#censusBox').hidden=!/^\d+[a-z-]*\s+[a-z]/i.test(q)||q.length<7;
  $('[data-act="census"]').disabled=false;
  clearTimeout(queryTimer);queryController?.abort();
  const local=localResults(q);
  if(!q){
    let recents=dedup(state.trips.flatMap(t=>[...t.stops].reverse())).slice(0,6);
    const existing=current.stops[editing.index];
    if(existing)recents=[existing,...recents.filter(p=>p!==existing)];
    showResults(recents,recents.length?tr('已使用的地点','Recent places'):'', '<p class="hint">'+tr('可粘贴多行地点，逐条确认。同名地点可加城市或邮编。也支持纬度、经度和带地点坐标的 Google Maps 长链接。','Paste several lines to confirm places one by one. Add a city or ZIP code to tell same-name places apart. Latitude, longitude, and full Google Maps links with coordinates also work.')+'</p>');
    return;
  }
  const coords=parsePlace(q);
  if(coords)return showResults([coords],tr('使用坐标','Use coordinates'));
  if(/^https?:/i.test(q))return showResults([], '', '<p class="hint">'+tr('这个链接没有可读取的地点坐标。请在地图中长按地点，复制经纬度后粘贴，也可以直接在这里选点。','This link has no readable coordinates. Long-press the place in a map app, copy its coordinates and paste them, or pick it on the map here.')+'</p>');
  if(q.length<2)return showResults(local,'','<p class="hint">'+tr('再输入几个字，按城市或详细地址查找。','Type a bit more. Search by city or full address.')+'</p>');
  const ctl=queryController=new AbortController();
  const busy='<div class="hint"><i class="spin"></i>'+tr(' 正在搜索地点…',' Searching…')+'</div>';
  showResults(local,local.length?tr('路线中的地点','Places on your routes'):'',busy);
  queryTimer=setTimeout(async()=>{
    let hits=[],error=false;
    try{
      const ref=viewer.map.getCenter().wrap();
      const loc=current.stops[editing.index]||current.stops.at(-1)||(userPanned?{lat:ref.lat,lon:ref.lng}:null);
      hits=await photon(q,loc,ctl.signal);
    }catch{error=true;}
    if(ctl.signal.aborted)return;
    const merged=dedup([...hits,...local]);
    if(merged.length){
      showResults(merged,tr('地点匹配','Matches'),searchMore+'<br><a rel="noreferrer" class="googleCheck" target="_blank" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(q)+'">'+tr('在 Google Maps 核对地点','Check on Google Maps')+'</a>'+(error?'<p class="hint">'+tr('在线搜索暂时不可用，当前仅显示本机和示例地点。','Online search is unavailable. Showing saved and sample places only.')+'</p>':''));
    }else await moreResults(error);
  },fast?0:440);
}
async function moreResults(failed=false){
  const q=$('#query').value.trim(),hits=editing.hits;
  const ctl=queryController;
  showResults(hits,tr('搜索结果','Results'),'<p class="hint"><i class="spin"></i>'+tr(' 正在查找更多地点…',' Finding more places…')+'</p>');
  const extra=await extended(q,ctl.signal);
  if(ctl.signal.aborted)return;
  const merged=dedup([...hits.slice(0,8),...extra,...hits.slice(8)]);
  const info=failed?tr('地点服务连接失败。可重试，或使用坐标及地图选点。','Couldn\'t reach the place service. Retry, or use coordinates or pick on the map.'):tr('没有找到匹配地点。请加上城市、州或邮编，或尝试当地语言的店名。','No matches. Add a city, state, or ZIP code, or try the local name.');
  const link='<a rel="noreferrer" target="_blank" class="morelink" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(q)+'">'+tr('在 Google Maps 核对地点','Check on Google Maps')+'</a><p class="hint">'+tr('可复制地点坐标并返回粘贴。','You can copy the coordinates and paste them here.')+'</p>';
  showResults(merged,merged.length?tr('搜索结果','Results'):'',link,'<p class="hint">'+info+'</p><button data-act="extendRetry" class="morelink">'+tr('重新搜索','Search again')+'</button><br>');
}
async function censusLookup(){
  const q=$('#query').value.trim(),button=$('[data-act="census"]'),hits=editing.hits;
  clearTimeout(queryTimer);queryController?.abort();
  const ctl=queryController=new AbortController();
  button.disabled=true;
  showResults(hits,tr('美国门牌核对','U.S. address check'),'<p class="hint"><i class="spin"></i>'+tr(' 正在查询门牌号段…',' Looking up address ranges…')+'</p>');
  let found=[],reason=tr('未匹配到门牌。请填写门牌、街道、城市和州，或加上邮编。','No address match. Enter the number, street, city, and state, or add a ZIP code.');
  try{found=await usStreet(q,ctl.signal);}catch{reason=tr('美国门牌服务暂不可用。请查询附近地点或在地图上选点。','The U.S. address service is unavailable. Search a nearby place or pick on the map.');}
  if(ctl.signal.aborted)return;
  button.disabled=false;
  const help=found.length?tr('门牌坐标由街段号段估算，请确认实际入口。','Coordinates are estimated from street ranges. Confirm the actual entrance.'):reason;
  showResults([...found,...hits],tr('美国门牌核对','U.S. address check'),'<p class="hint">'+help+'</p>'+searchMore);
}
function endPick(){
  picking=null;$('#picker').hidden=true;$body.classList.remove('picking');mapPin?.remove();mapPin=null;
}
function startPick(opts={index:'add'}){
  if(opts.index==='add'&&current.stops.length>=50)return toast(tr('一条路线最多添加 50 个地点','A route can have up to 50 places'));
  picking={index:opts.index,asEnd:opts.asEnd,batch:opts.batch,prefill:$('#query')?.value.trim()||''};
  endSearch();hideMenu();$('#picker').hidden=false;$body.classList.add('picking');
  viewer.redraw();
}
function pickPoint(ll){
  const p={lat:+ll.lat.toFixed(6),lon:+ll.lng.toFixed(6)};
  if(!valid(p))return;
  const how=picking||{index:'add'};
  if(how.index==='add'&&current.stops.length>=50)return toast(tr('一条路线最多添加 50 个地点','A route can have up to 50 places'));
  mapPin?.remove();
  mapPin=L.circleMarker([p.lat,p.lon],{radius:9,color:'#fff',fillColor:'#f6592e',fillOpacity:1,weight:3}).addTo(viewer.map);
  const name=(how.prefill&&!how.prefill.startsWith('http')?how.prefill:'')||tr('地图选点 ','Map pin ')+(current.stops.length+1);
  let address='';
  promptText(tr('确认地图选点','Confirm map pin'),name,value=>usePoint({...p,name:value,sub:address||formatCoord(p),kind:'选点'},how),tr('给这个地点命名','Name this place'),'<p>'+formatCoord(p)+'</p><p id="nearAddress" style="margin-bottom:12px">'+tr('正在核对附近地址…','Checking nearby address…')+'</p>');
  const hint=$('#nearAddress'),box=$('#edittext');
  lookupPin(p).catch(()=>'').then(found=>{
    if(!hint.isConnected)return;
    address=found;hint.textContent=found?tr('附近 · ','Near · ')+found:tr('已使用选点坐标，可自行命名。','Using the pinned coordinates. You can name it.');
    if(found&&!how.prefill&&box.value===name){box.value=found.split(', ')[0];box.select();}
  });
}
function usePoint(p,opts){
  if(!opts||!p||!valid(p))return;
  const {index,asEnd}=opts;
  if(index==='add'&&current.stops.length>=50)return toast(tr('最多 50 个地点','Up to 50 places'));
  if(p.kind==='坐标' && p.name===p.sub)p={...p,sub:tr('经纬度选点','Coordinates')};
  const pos=index==='firstEnd'||index==='firstStart'?0:index==='add'?current.stops.length-Number(!asEnd&&!current.loop&&current.stops.length>=2):index;
  endSearch();endPick();
  mutate(t=>{
    const point={...p};
    // Search history can include another trip's assignments.
    delete point.day;delete point.anchor;
    if(typeof index!=='string')Object.assign(point,{day:t.stops[pos].day,anchor:t.stops[pos].anchor});
    t.stops.splice(pos,typeof index==='string'?0:1,point);
    if((t.stops.length===1||index==='firstStart')&&t.name===tr('新路线','New route')&&index!=='firstEnd')t.name=tr((p.city||p.name)+' 出发','From '+(p.city||p.name));
  });
  setSheet('default');
  const list=$('#itinerary'),el=$('#stops .row[data-id="'+pos+'"]');
  if(el && el.offsetTop+el.offsetHeight>list.clientHeight)list.scrollTop=el.offsetTop-list.clientHeight+el.offsetHeight+20;
  if(opts.batch && opts.batch.i+1<opts.batch.list.length){openSearch('add',{...opts.batch,i:opts.batch.i+1});return;}
  if(current.stops.length===1&&!current.loop)openSearch(index==='firstEnd'?'firstStart':'add');
}
function locate(choose=false){
  if(!navigator.geolocation)return toast(tr('当前浏览器无法定位，请手动选点。','This browser can\'t get your location. Pick a place manually.'));
  const ses=editing;
  toast(tr('正在请求当前位置…','Getting your location…'));
  navigator.geolocation.getCurrentPosition(pos=>{
    $('#toast').hidden=true;
    const p={lat:pos.coords.latitude,lon:pos.coords.longitude,name:tr('我的位置','My location')};
    if(choose){if(ses===editing)usePoint({...p,sub:formatCoord(p)},ses);}
    else {userPanned=true;viewer.locate(p);}
  },()=>toast(tr('定位不可用，请检查浏览器权限或手动选点。','Location unavailable. Check browser permissions or pick manually.')),{timeout:10000,maximumAge:60000});
}
function moveBetweenDays(from,to,d){
  const n=current.stops.length;
  if(!activePlan || !d || activePlan.of[from]===d)return move(from,to,true);
  if(from===0 || (!current.loop&&from===n-1)){
    toast(tr('固定起终点无法跨天拖动。','Fixed endpoints cannot move to a different day.')); return;
  }
  const count=activePlan.days.length;
  const target=Math.max(1,Math.min(to,n-1-Number(!current.loop)));
  resetDays();
  mutate(t=>{
    t.days={...settings(t),count};
    const [p]=t.stops.splice(from,1);p.day=d;t.stops.splice(target,0,p);
  });
  run(true);
}
function move(from,to,markManual=false){
  const n=current.stops.length;
  if(from===to||from<0||to<0||from>=n||to>=n)return;
  mutate(t=>{t.stops.splice(to,0,t.stops.splice(from,1)[0]);if(markManual)t.goal='manual';});
  if(markManual)toast(tr('已保留手动顺序，可切回时间或距离优先。','Your order is kept. You can switch back to fastest or shortest.'),tr('撤销','Undo'),undo);
}
function pointMenu(i,anchor,onMap=false){
  const p=current.stops[i],n=current.stops.length;
  if(!p)return;
  const heading='<div class="pophead">'+span(p.name,p.sub)+'</div>';
  showMenu(anchor,heading+
    btn('visit','clock',tr('停留与分天','Visit time and day'),mins(stay(p)))+
    (onMap?'':btn('focus','locate',tr('在地图上查看','Show on map')))+
    (i>0?btn('start','start',tr('设为起点','Set as start')):'')+
    (i!==n-1||current.loop?btn('end','flag',i===0?tr('终点也选这里','End here too'):tr('设为终点','Set as end')):'')+
    btn('replace','search',tr('更换地点','Change place'))+btn('rename','edit',tr('修改地点名称','Rename place'))+btn('del','trash',tr('移除地点','Remove place'),'','style="color:#ce4222"'),a=>{
    if(a==='visit')visit(i);
    if(a==='focus')focusStop(i);
    if(a==='replace')openSearch(i);
    if(a==='rename')promptText(tr('修改地点名称','Rename place'),p.name,name=>mutate(t=>t.stops[i].name=name,false,false));
    if(a==='del'){mutate(t=>{t.stops.splice(i,1);if(!t.stops.length)t.loop=false;});toast(tr('已移除 ','Removed ')+p.name,tr('撤销','Undo'),undo);}
    if(a==='start')move(i,0);
    if(a==='end')mutate(t=>{if(i===0)t.loop=true;else{t.loop=false;t.stops.push(t.stops.splice(i,1)[0]);}});
  });
}

let wipeArmed=false;
function library(){
  const line=(t,i,demo)=>'<div class="line '+(current.id===t.id?'current':'')+'">'+btn(demo?'example':'saved',t.mode==='car'?'car':'walk',demo?sampleName(t.name):t.name,summary(t),'data-i="'+i+'"')+(demo?'':'<button class="iconbtn" data-act="forget" data-i="'+i+'" aria-label="'+tr('删除路线','Delete route')+'">'+icon('trash',17)+'</button>')+'</div>';
  dialog(tr('我的路线','My routes'),'<p>'+tr('路线只保存在这台设备的当前浏览器里，不会上传，别人打开网站看不到。编辑示例时会创建自己的副本。','Routes stay in this browser on this device. Nothing is uploaded, and other visitors never see them. Editing a sample makes your own copy.')+'</p><div class="tracks">'+(state.trips.length?'<h3>'+tr('已保存','Saved')+'</h3>'+state.trips.map((t,i)=>line(t,i,false)).join('')+'<button class="wipe" data-act="wipe">'+(wipeArmed?tr('再点一次，清除全部已保存路线','Click again to clear every saved route'):tr('清除本机保存的路线','Clear saved routes on this device'))+'</button>':'')+'<h3>'+tr('示例路线','Samples')+'</h3>'+samples.map((t,i)=>line(t,i,true)).join('')+'</div><div class="dialog-actions"><button data-act="pasteTrip" class="secondary">'+tr('导入链接','Import link')+'</button><button data-act="new" class="cta">'+icon('plus')+tr('新建路线','New route')+'</button></div>',(a,i)=>{
    if(a!=='wipe')wipeArmed=false;
    if(a==='wipe'){
      if(!wipeArmed){wipeArmed=true;return library();}
      wipeArmed=false;state.trips=[];
      try{localStorage.removeItem(key);}catch{}
      activate(fromSample(samples[0]));
      return toast(tr('已清除本机保存的路线','Saved routes cleared'));
    }
    if(a==='new')newTrip();
    if(a==='pasteTrip')pasteTrip();
    if(a==='saved')activate(state.trips[i]);
    if(a==='example')activate(fromSample(samples[i]));
    if(a==='forget'){
      const t=state.trips[i];state.trips.splice(i,1);
      if(current===t)activate(state.trips[0]||fromSample(samples[0]));else persist();
      library();toast(tr('已删除路线','Route deleted'),tr('撤销','Undo'),()=>{state.trips.unshift(t);activate(t);});
    }
  });
}
function itinerary(){return current.loop?[...current.stops,current.stops[0]]:current.stops;}
function google(ps){
  const ll=p=>p.lat.toFixed(6)+','+p.lon.toFixed(6);
  const q=new URLSearchParams({api:1,origin:ll(ps[0]),destination:ll(ps.at(-1)),travelmode:current.mode==='foot'?'walking':'driving'});
  if(ps.length>2)q.set('waypoints',ps.slice(1,-1).map(ll).join('|'));
  return 'https://www.google.com/maps/dir/?'+q;
}
function details(){
  const {road,stops,loop}=current;
  if(!road)return;
  const ps=itinerary(),r=road.legs;
  let html='<div class="cardtext">'+span(summary(current),goals[current.goal]+' · '+(road.exact===false?tr('近似优化 · ','Approximate · '):'')+road.source)+'</div><div class="journey">';
  if(road.estimated)html+='<p class="warn">'+tr('仅有路网矩阵估算，尚未取得道路轨迹。','Road matrix estimates only. Route geometry unavailable.')+'</p>';
  const startLabel=clock(settings(current).start);
  ps.forEach((p,i)=>{
    const part=activePlan?.days.find(b=>b.from===i);
    if(part)html+=(activePlan.days.length>1?dayHeading(part):'<h3>'+tr('全程 ','Total ')+durationText(part.duration)+(part.over?' · '+tr('超出预算 ','Over by ')+durationText(part.over*60):'')+'</h3>')+'<p>'+startLabel+' · '+tr('交通 ','Travel ')+durationText(part.drive)+' · '+tr('停留 ','Visits ')+durationText(part.duration-part.drive)+'</p>';
    if(r[i-1])html+='<div class="leg">'+icon(current.mode==='car'?'car':'walk',16)+dist(r[i-1].distance)+' · '+time(r[i-1].duration)+'<a style="margin-left:auto" href="'+esc(google(ps.slice(i-1,i+1)))+'" target="_blank" rel="noopener" aria-label="'+tr('Google Maps 分段导航','Navigate this leg in Google Maps')+'">'+icon('navigation',16)+'</a></div>';
    const far=road.snaps[i]>(current.mode==='car'?200:90);
    html+='<div class="line">'+step(i,stops.length,loop)+'<span class="words"><strong>'+esc(p.name)+'</strong>'+(i<stops.length?'<small>'+tr('停留 ','Visit ')+mins(stay(p))+'</small>':'')+(far?'<small class="warn">'+tr('距可通行道路约 ','About ')+dist(road.snaps[i])+tr('，请核对入口',' from a drivable road. Check the entrance')+'</small>':'')+'</span></div>';
  });
  html+='</div>'+assumptions()+'<p style="margin-top:14px">'+tr('分天含停留。总里程旁的时长仅计交通。','Day totals include visits. The route summary shows travel time only.')+'</p><div class="dialog-actions"><button class="cta" data-act="export">'+icon('share',18)+tr('导出路线与导航','Export route and navigation')+'</button></div>';
  dialog(tr('分段路程','Legs'),html,a=>{if(a==='export')exportRoute();});
}
function downloadGPX(){
  const ps=itinerary();
  let xml='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Routelet" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>'+esc(current.name)+'</name><desc>Route data © OpenStreetMap contributors</desc></metadata>';
  xml+=ps.map(p=>'<wpt lat="'+p.lat+'" lon="'+p.lon+'"><name>'+esc(p.name)+'</name></wpt>').join('');
  xml+='<rte><name>'+esc(current.name)+'</name>'+ps.map(p=>'<rtept lat="'+p.lat+'" lon="'+p.lon+'"><name>'+esc(p.name)+'</name></rtept>').join('')+'</rte>';
  if(current.road?.shapes.length)xml+='<trk><name>'+esc(current.name)+'</name>'+current.road.shapes.map(s=>'<trkseg>'+decode(s).map(([y,x])=>'<trkpt lat="'+y+'" lon="'+x+'"/>').join('')+'</trkseg>').join('')+'</trk>';
  xml+='</gpx>';
  const url=URL.createObjectURL(new Blob([xml],{type:'application/gpx+xml'}));
  const a=document.createElement('a');a.href=url;a.download=current.name.replace(/[\\/:*?"<>|]/g,'_')+'.gpx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function copyItinerary(){
  const text=[current.name,summary(current),...(current.road?.estimated?[tr('路网估算，暂无道路轨迹','Estimates only. No route geometry.')]:[]),...itinerary().map((p,i)=>[activePlan?.days.length>1?dayName(activePlan.of[i]||activePlan.days.length):'',String(i+1)+'. '+p.name,i<current.stops.length?mins(stay(p)):'',p.sub,formatCoord(p),current.road?.legs[i-1]?tr('至本站 ','To this stop ')+dist(current.road.legs[i-1].distance)+' · '+time(current.road.legs[i-1].duration):''].filter(Boolean).join('  '))].join('\n');
  try{await navigator.clipboard.writeText(text);toast(tr('已复制行程','Itinerary copied'));}
  catch{dialog(tr('复制行程','Copy itinerary'),'<textarea readonly class="box" rows="12" style="width:100%">'+esc(text)+'</textarea>');$('#dialog textarea').select();}
}
function exportRoute(){
  const ps=itinerary(),max=mobile()?4:10;
  let links='';
  const ranges=activePlan?.days.map(b=>[Math.max(0,b.from-1),b.to+Number(current.loop&&b.to===current.stops.length),b.d])||[[0,ps.length,1]];
  for(const [lo,hi,d] of ranges)for(let i=lo;i<hi-1;i+=max){
    const part=ps.slice(i,Math.min(hi,i+max+1));
    links+='<a class="menurow" href="'+esc(google(part))+'" target="_blank" rel="noopener">'+icon('navigation',20)+span((ranges.length>1?dayName(d)+' · ':'')+(hi-lo>max+1?tr('第 ','Part ')+(Math.floor((i-lo)/max)+1)+tr(' 段 · ',' · '):'')+tr('在 Google Maps 打开','Open in Google Maps'),part[0].name+tr(' 至 ',' to ')+part.at(-1).name)+'</a>';
  }
  dialog(tr('导出路线与导航','Export route and navigation'),'<div class="cardtext">'+span(current.name,summary(current))+'</div>'+links+'<p>'+(ps.length>max+1?tr('为保留所有地点，已按导航上限分段。','Split into parts to keep every place within the navigation limit. '):'')+tr('Google Maps 会按当前顺序重新计算道路。','Google Maps recalculates roads in this order. ')+(!current.road?tr('尚未自动规划，将使用列表中的顺序。','Not planned yet, so the list order is used.'):'')+'</p><div class="separate">'+btn('copy','copy',tr('复制行程','Copy itinerary'))+btn('link','route',tr('复制地点链接','Copy place link'),tr('含坐标、停留时长和分天设置','Includes coordinates, visit times and day settings'))+btn('gpx','download',tr('下载 GPX 文件','Download GPX'),current.road?.shapes.length?tr('包含地点和实际路线轨迹','Includes places and the route track'):tr('仅含当前地点和顺序','Places and order only'))+'</div>',a=>{if(a==='gpx')downloadGPX();if(a==='copy')copyItinerary();if(a==='link')copyRouteLink();});
}
function about(){
  dialog(tr('路线与地图数据','Route and map data'),'<p>'+tr('搜索由 Photon 提供，更多地标和城市来自 Wikipedia 与 GeoNames（Open-Meteo）。公开记录可能遗漏新门店或入口。可粘贴坐标，或在地图选点后自定义名称。','Search uses Photon, with more landmarks and cities from Wikipedia and GeoNames (Open-Meteo). Public records can miss new shops or entrances. You can paste coordinates, or pick on the map and name the place.')+'</p>'+
  '<p id="fresh"></p><h3>'+tr('如何规划','How planning works')+'</h3><p>'+tr('首尾固定，最多输入 50 个地点。默认保留一天，超出预算时可采纳分天建议，或在路线菜单设置天数。多日模式会尝试重排地点以减少超时和最忙一天的负担，结果可能为近似解。距离优先比较路网服务返回的各段推荐路线里程。公共服务有时会限制范围或请求频率。','Start and end stay fixed, with up to 50 places. Trips start as one day. Accept a split suggestion or change Trip days in the route menu. Multi-day search tries different orders to reduce overruns and the busiest day. Results may be approximate. Shortest compares the distance of each recommended leg from the routing service. Public services sometimes limit area or request rate.')+'</p>'+
  '<h3>'+tr('数据来源与隐私','Data sources and privacy')+'</h3><p>'+tr('路线存在当前浏览器。在线搜索会将查询词和附近参考位置发给地点服务，规划时将地点坐标发给 OSRM 或 Valhalla。底图请求会包含当前地图区域。仅在点击核对美国门牌后，完整地址才会提交给美国人口普查局。该服务按号段估算位置。请避免输入敏感信息。','Routes are stored in this browser. Online search sends your query and a nearby reference point to the place service; planning sends stop coordinates to OSRM or Valhalla. Map tiles requests include the current map area. A full address goes to the U.S. Census only when you click the address check, and that service estimates positions from number ranges. Avoid entering sensitive information.')+'</p>'+
  '<p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> · <a href="https://project-osrm.org/" target="_blank">OSRM</a> · <a href="https://www.fossgis.de/" target="_blank">FOSSGIS</a> · <a href="https://open-meteo.com/" target="_blank">Open-Meteo</a> · <a href="https://www.geonames.org/" target="_blank">GeoNames</a> · <a href="https://geocoding.geo.census.gov/" target="_blank">U.S. Census</a></p>');
  const line=$('#fresh');
  getJSON('https://photon.komoot.io/status',undefined,4800).then(d=>{
    if(d.import_date)line.textContent=tr('Photon 地点数据日期为 ','Photon place data is from ')+d.import_date.slice(0,10)+tr('，不同地点的更新速度各异。','. Places update at different rates.');
  }).catch(()=>{line.textContent=tr('暂时无法读取地点库的更新日期。','Couldn\'t read the place data date.');});
}
function more(anchor){
  showMenu(anchor,btn('saved','folder',tr('我的路线','My routes'))+btn('rename','edit',tr('重命名路线','Rename route'))+
    btn('days','calendar',tr('分天设置','Trip days'))+
    (current.stops.length>1?btn('flip','swap',current.loop?tr('反向走环线','Reverse the loop'):tr('交换起点和终点','Swap start and end')):'')+
    (previous?btn('undo','undo',tr('撤销上一步','Undo last step')):'')+
    btn('units','ruler',state.units==='km'?tr('切换为英里','Use miles'):tr('切换为公里','Use kilometers'))+
    btn('about','info',tr('路线与地图数据','Route and map data')),a=>{
      if(a==='saved')library();
      if(a==='days')daysDialog(current,activePlan,dialog,adjust);
      if(a==='rename')renameTrip();
      if(a==='flip')mutate(t=>{if(t.loop)t.stops=[t.stops[0],...t.stops.slice(1).reverse()];else t.stops.reverse();});
      if(a==='undo')undo();
      if(a==='units'){state.units=state.units==='km'?'mi':'km';persist();render(false);}
      if(a==='about')about();
    });
}
function renameTrip(){promptText(tr('路线名称','Route name'),current.name,name=>mutate(t=>t.name=name,false,false));}
function goalMenu(anchor){
  showMenu(anchor,Object.entries(goals).map(([k,v])=>btn(k,k==='manual'?'grip':k==='distance'?'ruler':'clock',v,k==='manual'?tr('保留你排好的先后顺序','Keep the order you set'):k==='duration'?tr('优先节省路上时间','Least time on the road'):tr('优先减少推荐路段的总里程','Least total distance'))).join(''),a=>{
    if(a!==current.goal)mutate(t=>t.goal=a);
  });
  $('[data-act="'+current.goal+'"]',$('#popover')).classList.add('active');
}
function layerMenu(anchor){
  showMenu(anchor,btn('paper','map',tr('米白底图','Paper map'))+btn('street','layers',tr('标准街道图','Street map'))+btn('units','ruler',state.units==='km'?tr('切换为英里','Use miles'):tr('切换为公里','Use kilometers'))+btn('about','info',tr('地图数据','Map data')),a=>{
    if(a==='units'){state.units=state.units==='km'?'mi':'km';persist();render(false);}
    else if(a==='about')about();
    else viewer.base.switchMap(a);
  });
  $('[data-act="'+viewer.base.type()+'"]',$('#popover')).classList.add('active');
}
function resize(){setSheet($body.classList.contains('collapsed')?'default':$body.classList.contains('expanded')?'default':'expanded');}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'),a=b?.dataset.act,i=Number(b?.dataset.i);
  if(a==='toast'){$('#toast').hidden=true;toastFn?.();return;}
  if(e.target===$('#shade')||a==='close'){hideDialog();mapPin?.remove();return;}
  if(b?.closest('#dialog')){dialogAction?.(a,i);return;}
  if(b?.closest('#popover')){const fn=menuAction;hideMenu();fn?.(a,i);return;}
  if(!e.target.closest('.pin'))hideMenu();
  if(!b)return;
  switch(a){
    case 'splitDays':applySplit(i);break;
    case 'dismissDays':$('#dayBar').hidden=true;break;
    case 'days':daysDialog(current,activePlan,dialog,adjust);break;
    case 'stay':visit(i);break;
    case 'fold':{
      const wrap=b.closest('.daygroup'), panel=$('.daylist',wrap);
      panel.hidden=!panel.hidden;
      if(panel.hidden)folded.add(i);else folded.delete(i);
      b.setAttribute('aria-expanded',!panel.hidden);
      $('.i',b).outerHTML=icon(panel.hidden?'right':'down',15);
      break;
    }
    case 'viewDay':showDay(i);break;
    case 'lang':setLang(lang==='en'?'zh':'en');break;
    case 'new':newTrip();break;
    case 'library':library();break;
    case 'more':more(b);break;
    case 'name':renameTrip();break;
    case 'car':case 'foot':if(a!==current.mode)mutate(t=>t.mode=a);break;
    case 'goal':goalMenu(b);break;
    case 'loop':mutate(t=>t.loop=!t.loop);break;
    case 'add':openSearch('add');break;
    case 'inputEnd':openSearch(current.stops.length?'add':'firstEnd');break;
    case 'edit':openSearch(i);break;
    case 'place':pointMenu(i,b);break;
    case 'plan':run();break;
    case 'details':details();break;
    case 'export':exportRoute();break;
    case 'pick':startPick(editing||undefined);break;
    case 'pickCancel':{const opts=picking;endPick();viewer.redraw();if(opts?.batch)openSearch(opts.index,opts.batch);break;}
    case 'layers':layerMenu(b);break;
    case 'fit':focusedDay=0;$$('[data-act="viewDay"]').forEach(x=>x.setAttribute('aria-pressed','false'));viewer.fit();break;
    case 'locate':locate();break;
    case 'zoomin':viewer.map.zoomIn();break;
    case 'zoomout':viewer.map.zoomOut();break;
    case 'resize':if(!handleY?.moved)resize();break;
    case 'endSearch':endSearch();viewer.redraw();break;
    case 'searchPick':startPick(editing);break;
    case 'myPlace':locate(true);break;
    case 'clearQ':$('#query').value='';$('#query').focus();queryChanged();break;
    case 'asEnd':case 'asMid':
      editing.asEnd=a==='asEnd';$$('.addtype button').forEach(x=>x.classList.toggle('selected',x===b));break;
    case 'skip':{
      const batch=editing.batch;
      if(batch.i+1>=batch.list.length)endSearch();else openSearch('add',{...batch,i:batch.i+1});
      break;
    }
    case 'hit':usePoint(editing.hits[i],editing);break;
    case 'extend':moreResults();break;
    case 'extendRetry':queryChanged(true);break;
    case 'census':censusLookup();break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#shade').hidden){hideDialog();mapPin?.remove();}
    else if(!$('#popover').hidden)hideMenu();
    else if(editing)endSearch();
    else if(picking)endPick();
    return;
  }
  if(e.key==='Enter'&&!e.isComposing&&e.target.id==='edittext')dialogAction?.('submit');
  if(e.key==='Tab'&&!$('#shade').hidden){
    const controls=$$('#dialog button,#dialog input,#dialog select,#dialog a,#dialog textarea');
    if(e.shiftKey && e.target===controls[0]){e.preventDefault();controls.at(-1)?.focus();}
    else if(!e.shiftKey && e.target===controls.at(-1)){e.preventDefault();controls[0]?.focus();}
  }
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    const d=e.key==='ArrowUp'?-1:1;
    if(e.target.classList.contains('grip')){
      e.preventDefault();const i=Number(e.target.dataset.i);
      if(current.stops[i+d])moveBetweenDays(i,i+d,activePlan?.of[i+d]);
      $('.grip[data-i="'+(i+d)+'"]')?.focus();
    }else if(e.target.closest('#results')){
      e.preventDefault();const hits=$$('#results button');(hits[hits.indexOf(e.target)+d]||$('#query')).focus();
    }
  }
});
$('#itinerary').addEventListener('scroll',hideMenu);
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('#handle')){handleY={y:e.clientY,moved:false};$('#handle').setPointerCapture(e.pointerId);}
  const el=e.target.closest('.grip');if(!el || e.button!==0)return;
  const from=Number(el.dataset.i);
  drag={from,to:from,el,y:e.clientY};el.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(Math.abs(drag.y-e.clientY)<4)return;
  const bucket=$('#itinerary'),rect=bucket.getBoundingClientRect();
  if(e.clientY>rect.bottom-25)bucket.scrollTop+=10;if(e.clientY<rect.top+18)bucket.scrollTop-=10;
  // Group headers and folded groups have different heights. Hit-test
  // displayed positions, including headers as drop targets.
  const targets=$$('#stops .row[data-id],#stops .dayhead').filter(r=>r.offsetHeight && !(+r.dataset.id>=current.stops.length));
  const nearest=targets.map(r=>{const box=r.getBoundingClientRect();return {r,gap:Math.abs(e.clientY-box.top-box.height/2)};}).sort((a,b)=>a.gap-b.gap)[0]?.r;
  if(!nearest)return;
  drag.day=Number(nearest.closest('.daygroup')?.dataset.day)||0;
  drag.to=nearest.dataset.id!==undefined?Number(nearest.dataset.id):activePlan.days[drag.day-1].from;
  targets.forEach(r=>{r.classList.toggle('target',r===nearest);r.classList.toggle('dragging',r===drag.el.closest('.row'));});
});
document.addEventListener('pointerup',e=>{
  if(e.target.closest('#handle')&&handleY){
    const delta=e.clientY-handleY.y;
    handleY.moved=Math.abs(delta)>15;
    if(handleY.moved)setSheet(delta>0?($body.classList.contains('expanded')?'default':'collapsed'):($body.classList.contains('collapsed')?'default':'expanded'));
  }
  if(drag){
    $$('.target,.dragging').forEach(r=>r.classList.remove('target','dragging'));moveBetweenDays(drag.from,drag.to,drag.day);drag=null;
  }
});
document.addEventListener('pointercancel',()=>{drag=null;handleY=null;$$('.target,.dragging').forEach(r=>r.classList.remove('target','dragging'));});

import {pack,unpack} from './transfer.js?v=days2';
async function copyRouteLink(){
  const url=location.origin+location.pathname+pack(current);
  try{await navigator.clipboard.writeText(url);toast(tr('已复制。持有链接的人可以查看地点和分天设置。','Link copied. Anyone with it can see stops and day settings.'));}
  catch{dialog(tr('复制地点链接','Copy place link'),'<textarea readonly class="box" rows="5" style="width:100%">'+esc(url)+'</textarea>');$('#dialog textarea').select();}
}
function pasteTrip(){
  dialog(tr('导入 Routelet 链接','Import a Routelet link'),
    '<p>'+tr('可粘贴旧版分享链接。导入时会新建副本，旧版链接需要核对停留时长。','Older links are supported. Import creates a copy. Review visit lengths on older trips.')+'</p>'+
    '<textarea class="box" rows="4" style="width:100%" id="tripUrl" maxlength="34000" placeholder="…/routelet/#trip=…" aria-label="Routelet URL"></textarea>'+
    '<p class="over" role="alert" id="linkError"></p><div class="dialog-actions"><button class="secondary" data-act="close">'+tr('取消','Cancel')+'</button><button class="cta" data-act="review">'+tr('预览','Preview')+'</button></div>',a=>{
      if(a!=='review')return;
      const value=$('#tripUrl').value.trim();
      try{ reviewTrip(unpack(value.slice(value.indexOf('#')))); }
      catch{ $('#linkError').textContent=tr('请粘贴完整的 Routelet 分享链接。','Paste the complete Routelet share link.'); }
    });
}
function receiveLink(){
  if(!location.hash.startsWith('#trip='))return;
  const hash=location.hash;
  history.replaceState(null,'',location.pathname+location.search);
  try{reviewTrip(unpack(hash));
  }catch{toast(tr('地点链接不完整，请重新复制。','The place link is incomplete. Copy it again.'));}
}
function reviewTrip(t){
    dialog(tr('导入地点清单','Import place list'),'<div class="cardtext">'+span(t.name,summary(t))+'</div><p>'+esc(t.stops.map(p=>p.name).join(' · '))+'</p><div class="dialog-actions"><button class="secondary" data-act="close">'+tr('取消','Cancel')+'</button><button data-act="import" class="cta">'+tr('导入并规划','Import and plan')+'</button></div>',a=>{
      if(a==='import'){activate({...t,id:uid()});run();}
    });
}
window.addEventListener('hashchange',receiveLink);receiveLink();
