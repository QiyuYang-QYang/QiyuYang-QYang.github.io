import {icon,esc,span,btn,$,$$,mobile} from './icons.js';
import {atlas} from './atlas.js';
import samples from './examples.js';
import {plan,photon,parsePlace,geoDistance,extended,usStreet,lookupPin,getJSON,decode} from './network.js';
const $body=document.body, goals={duration:'时间优先',distance:'距离优先',manual:'当前顺序'};
const clone=ob=>JSON.parse(JSON.stringify(ob));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const key='wayfold-trips-1';
function readState(){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
const state=readState();
state.trips??=[];state.units??='km';
const fromSample=d=>{const {matrix,...row}=d;return {...clone(row),demo:true};};
let current=state.trips.find(t=>t.id===state.active)||fromSample(samples.find(t=>t.id===state.active)||samples[0]);
let previous=null,task=null,editing=null,picking=null,dialogAction=null,menuAction=null,toastTimer,toastFn,priorFocus,drag,handleY;
let mapPin=null,userPanned=false;

const formatCoord=p=>p.lat.toFixed(6)+', '+p.lon.toFixed(6);
const dist=meters=>{
  const miles=state.units==='mi';
  const n=meters/(miles?1609.344:1000);
  if(n<.1)return Math.round(miles?meters*3.28084:meters)+(miles?' ft':' m');
  return n.toLocaleString('en-US',{maximumFractionDigits:1})+' '+(miles?'mi':'km');
};
const time=s=>{
  const m=Math.max(1,Math.round(s/60)),h=Math.floor(m/60);
  return (h?h+' 小时':'')+(m%60?(h?' ':'')+m%60+' 分钟':'');
};
const total=road=>road.legs.reduce((a,b)=>({distance:a.distance+b.distance,duration:a.duration+b.duration}),{distance:0,duration:0});
const summary=t=>[t.mode==='car'?'自驾':'步行',t.stops.length+' 个地点',...(t.road?[dist(total(t.road).distance),time(total(t.road).duration)]:[])].join(' · ');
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
    try{localStorage.setItem(key,JSON.stringify({...state,trips:state.trips.map((t,i)=>i>1?{...t,road:null}:t)}));toast('本机存储空间不足，较早路线仅保存地点。');}
    catch{toast('当前浏览器无法保存行程，请在离开前导出。',null,null,true);}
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
  d.innerHTML='<div class="dialoghead"><h2 id="dialog-title">'+esc(title)+'</h2><button class="iconbtn" data-act="close" aria-label="关闭">'+icon('x',18)+'</button></div>'+html;
  dialogAction=handler;d.scrollTop=0;
  ($('input',d)||$('button',d))?.focus({preventScroll:true});
}
function promptText(title,value,cb,placeholder='',info=''){
  dialog(title,info+'<input class="box" id="edittext" maxlength="120" placeholder="'+esc(placeholder)+'" aria-label="'+esc(title)+'" value="'+esc(value)+'"><div class="dialog-actions"><button data-act="close" class="secondary">取消</button><button class="cta" data-act="submit">确定</button></div>',a=>{
    if(a==='submit'){let v=$('#edittext').value.trim();if(!v){$('#edittext').focus();return;}hideDialog();cb(v);}
  });
  $('#edittext').select();
}
function clearTask(){task?.abort();task=null;}
function mutate(fun,invalidate=true,focus=true){
  endPick();clearTask();hideMenu();backup();fun(current);
  if(invalidate)current.road=null;
  persist();render(focus);
}
function undo(){
  if(!previous)return;
  clearTask();
  const old=current;current=previous;previous=null;
  if(current.demo && !old.demo)state.trips=state.trips.filter(t=>t.id!==old.id);
  persist();render();
}
function activate(t){
  $('#toast').hidden=true;
  clearTask();endSearch();endPick();hideMenu();hideDialog();previous=null;current=t;
  $('#itinerary').scrollTop=0;
  persist();setSheet('default');render();
}
function newTrip(){
  const empty=state.trips.find(t=>!t.stops.length && t.name==='新路线');
  activate(empty||{id:uid(),name:'新路线',stops:[],mode:current.mode,loop:false,road:null,goal:'duration'});
  openSearch('add');
}
function step(i,stopCount,loop){
  const start=i===0,end=i===(loop?stopCount:stopCount-1);
  return '<span class="step '+(start?'start':end?'end':'')+'">'+(start?'<span class="origin"></span>':end?icon('flag',14):i)+'</span>';
}
const rowRole=i=>i===0?'起点':i===current.stops.length-1&&!current.loop?'终点':'途经点 '+i;
function row(p,i,back=false){
  const label=back?'返回起点':rowRole(i);
  const inner=back?span(p.name,'回到起点'):span(p.name,p.sub);
  return '<div class="row" data-id="'+i+'">'+step(i,current.stops.length,current.loop)+'<div class="field"><button class="editstop" title="'+esc(label+' · '+p.name+' · '+p.sub)+'" aria-label="'+esc(label+' '+p.name+'，更换地点')+'" data-act="edit" data-i="'+(back?0:i)+'">'+inner+'</button>'+
    (back?'<button data-act="loop" class="iconbtn" aria-label="取消返回起点">'+icon('x',17)+'</button>':'<button data-act="place" class="mini" data-i="'+i+'" aria-label="'+esc(p.name)+' 选项" title="设为起终点、移除或更改地点">'+icon('dots',16)+'</button><button data-act="grip" data-i="'+i+'" class="grip mini" aria-label="拖动排序或用上下键调整" title="拖动排序">'+icon('grip',17)+'</button>')+'</div></div>';
}
function placeholder(first){
  return '<div class="row empty">'+step(first?0:1,2,false)+'<div class="field"><button class="editstop" data-act="'+(first?'add':'inputEnd')+'">'+(first?'输入起点':'输入终点')+'</button><button data-act="pick" class="iconbtn" title="地图选点" aria-label="地图选点">'+icon('pin',18)+'</button></div></div>';
}
function planButton(message){
  const el=$('#plan');
  el.disabled=false;
  el.innerHTML=message?'<i class="spin"></i>'+esc(message)+'<small>取消</small>':icon('route',21)+(current.goal==='manual'?'按当前顺序规划':'自动规划路线');
  el.setAttribute('aria-busy',String(!!message));
}
function render(focus=true){
  const {stops,mode,goal,loop,road,name}=current;
  $('#name').innerHTML='<span>'+esc(name)+'</span>'+icon('edit',16);
  $('#name').title='重命名路线';
  $$('.segment button').forEach(b=>{b.classList.toggle('selected',b.dataset.act===mode);b.setAttribute('aria-pressed',String(b.dataset.act===mode));});
  $('#goal').innerHTML=icon('sliders',16)+goals[goal]+icon('down',14);
  $('#loop').setAttribute('aria-checked',loop);
  $('#count').textContent=stops.length;
  $('#stops').innerHTML=stops.map((p,i)=>row(p,i)).join('')+(!stops.length?placeholder(true):'')+(loop&&stops.length?row(stops[0],stops.length,true):stops.length<2?placeholder(false):'');
  $$('#stops .row').forEach(el=>{
    let idx=Number(el.dataset.id);if(idx===stops.length)idx=0;
    el.addEventListener('mouseenter',()=>viewer.flash(idx,true));
    el.addEventListener('mouseleave',()=>viewer.flash(idx,false));
  });
  $('#summary').innerHTML='';
  if(road){
    const totals=total(road);
    const bold=s=>s.replace(/([\d,.]+)/g,'<b>$1</b>');
    $('#summary').innerHTML='<div class="brief">'+icon('route',18)+'<span>'+bold(dist(totals.distance))+'</span></div><div class="brief">'+icon('clock',17)+'<span>'+bold(time(totals.duration))+'</span></div><button data-act="details">详情'+icon('right',15)+'</button>';
  }
  $('#share').disabled=stops.length<2;
  $('#quickAdd').disabled=stops.length>=50;$('#add').disabled=stops.length>=50;
  planButton();viewer.render(current,focus,state.units);
}
async function run(){
  $('#toast').hidden=true;endPick();
  if(task){clearTask();planButton();toast('已取消规划');return;}
  if(current.stops.length<2){openSearch('add');return;}
  hideMenu();const controller=task=new AbortController();
  const progress=message=>{if(task===controller)planButton(message);};
  try{
    const t0=Date.now();
    progress('正在计算路线…');
    const result=await plan(current,controller.signal,progress);
    if(Date.now()-t0<300)await new Promise(r=>setTimeout(r,300));
    if(task!==controller)return;
    const reordered=result.stops.some((s,i)=>s!==current.stops[i]);
    if(reordered)backup();
    Object.assign(current,result);
    $('#itinerary').scrollTop=0;persist();setSheet('default');render();
    const far=result.road.snaps.findIndex(d=>d>(current.mode==='car'?200:90));
    if(far!==-1)toast('「'+(current.stops[far]||current.stops[0]).name+'」距可通行道路约 '+dist(result.road.snaps[far])+'，请核对入口。','详情',details,true);
    else if(reordered)toast('已优化 '+current.stops.length+' 个地点的顺序','撤销',undo);
    else toast(current.goal==='manual'?'已按当前顺序规划':result.road.exact===false?'已生成推荐顺序':current.stops.length<4?'已生成路线':'已规划路线，原顺序无需调整');
  }catch(e){
    if(task!==controller)return;
    toast(e.message||'路线服务暂时不可用，请重试。','重试',run,true);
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
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));

const viewer=atlas({
  isExample:()=>current.demo&&current.id==='sf',
  fail:failed=>toast(failed?'未能加载地图。请检查网络后重试。':'已切换到标准街道图层'),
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
new ResizeObserver(moreStops).observe($('#itinerary'));
new ResizeObserver(moreStops).observe($('#stops'));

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
  if(index==='add' && current.stops.length>=50){toast('一条路线最多添加 50 个地点');return;}
  hideMenu();clearTask();planButton();endPick();endSearch();
  const adding=index==='add'||index==='firstEnd'||index==='firstStart',n=current.stops.length;
  const insert=adding && n>=2&&!current.loop;
  const title=batch&&n>0?'确认下一个地点':index==='firstEnd'?'选择终点':index==='firstStart'?'选择起点':adding?(n===0?'选择起点':n===1&&!current.loop?'选择终点':'添加地点'):'更换'+rowRole(index);
  editing={index,hits:[],asEnd:batch?.asEnd||false,batch};
  $body.classList.add('searching');$('#search').hidden=false;
  $('#search').innerHTML='<div class="subhead"><h2>'+title+'</h2><button data-act="endSearch" class="iconbtn" aria-label="关闭搜索">'+icon('x')+'</button></div>'+
    '<div class="searchbox">'+icon('search',19)+'<input autocomplete="off" enterkeyhint="search" id="query" placeholder="输入地点、详细地址或经纬度" aria-label="搜索地点或地址"><button data-act="clearQ" class="iconbtn" aria-label="清空搜索" hidden>'+icon('x',17)+'</button></div>'+
    (batch?'<div class="batch"><span>逐条确认 · '+(batch.i+1)+' / '+batch.list.length+'</span><button data-act="skip">跳过这条</button></div>':'')+
    (insert&&!batch?'<div class="addtype segment"><button data-act="asMid" class="selected">添加途经点</button><button data-act="asEnd">设为新终点</button></div>':'')+
    '<div id="censusBox" hidden><button data-act="census" class="morelink">'+icon('map',16)+'用美国人口普查局核对门牌</button></div><div class="quick"><button data-act="searchPick" class="searchbtn">'+icon('pinplus',18)+'地图选点</button><button data-act="myPlace" class="searchbtn">'+icon('locate',18)+'我的位置</button></div><div id="results" aria-live="polite"></div>';
  const input=$('#query');input.focus({preventScroll:true});
  if(batch){input.value=batch.list[batch.i];input.select();}
  input.addEventListener('paste',e=>{
    if(index!=='add')return;
    const items=e.clipboardData?.getData('text/plain')?.split(/[\r\n]+/).map(s=>s.trim().replace(/^([-*•]\s+|\d{1,2}[.、)]\s+)/,'')).filter(Boolean);
    if(!items || items.length<2)return;
    e.preventDefault();
    if(items.length+n>50){toast('本条路线还可以添加 '+(50-n)+' 个地点，请缩短清单。');return;}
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
  $('#results').innerHTML=(caption?'<h3>'+esc(caption)+'</h3>':'')+editing.hits.map((p,i)=>'<button class="menurow" data-act="hit" data-i="'+i+'">'+icon('pin',18)+span(p.name,p.sub)+'<span class="kind">'+esc(p.kind||'')+'</span></button>').join('')+
    (hits.length?'':empty)+tail;
}
const searchMore='<button data-act="extend" class="morelink">'+icon('search',16)+'查找更多城市和地标</button>';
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
    showResults(recents,recents.length?'已使用的地点':'', '<p class="hint">可粘贴多行地点，逐条确认。同名地点可加城市或邮编。也支持纬度、经度和带地点坐标的 Google Maps 长链接。</p>');
    return;
  }
  const coords=parsePlace(q);
  if(coords)return showResults([coords],'使用坐标');
  if(/^https?:/i.test(q))return showResults([], '', '<p class="hint">这个链接没有可读取的地点坐标。请在地图中长按地点，复制经纬度后粘贴，也可以直接在这里选点。</p>');
  if(q.length<2)return showResults(local,'','<p class="hint">再输入几个字，按城市或详细地址查找。</p>');
  const ctl=queryController=new AbortController();
  const busy='<div class="hint"><i class="spin"></i> 正在搜索地点…</div>';
  showResults(local,local.length?'路线中的地点':'',busy);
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
      showResults(merged,'地点匹配',searchMore+'<br><a rel="noreferrer" class="googleCheck" target="_blank" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(q)+'">在 Google Maps 核对地点</a>'+(error?'<p class="hint">在线搜索暂时不可用，当前仅显示本机和示例地点。</p>':''));
    }else await moreResults(error);
  },fast?0:440);
}
async function moreResults(failed=false){
  const q=$('#query').value.trim(),hits=editing.hits;
  const ctl=queryController;
  showResults(hits,'搜索结果','<p class="hint"><i class="spin"></i> 正在查找更多地点…</p>');
  const extra=await extended(q,ctl.signal);
  if(ctl.signal.aborted)return;
  const merged=dedup([...hits.slice(0,8),...extra,...hits.slice(8)]);
  const info=failed?'地点服务连接失败。可重试，或使用坐标及地图选点。':'没有找到匹配地点。请加上城市、州或邮编，或尝试当地语言的店名。';
  const link='<a rel="noreferrer" target="_blank" class="morelink" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(q)+'">在 Google Maps 核对地点</a><p class="hint">可复制地点坐标并返回粘贴。</p>';
  showResults(merged,merged.length?'搜索结果':'',link,'<p class="hint">'+info+'</p><button data-act="extendRetry" class="morelink">重新搜索</button><br>');
}
async function censusLookup(){
  const q=$('#query').value.trim(),button=$('[data-act="census"]'),hits=editing.hits;
  clearTimeout(queryTimer);queryController?.abort();
  const ctl=queryController=new AbortController();
  button.disabled=true;
  showResults(hits,'美国门牌核对','<p class="hint"><i class="spin"></i> 正在查询门牌号段…</p>');
  let found=[],reason='未匹配到门牌。请填写门牌、街道、城市和州，或加上邮编。';
  try{found=await usStreet(q,ctl.signal);}catch{reason='美国门牌服务暂不可用。请查询附近地点或在地图上选点。';}
  if(ctl.signal.aborted)return;
  button.disabled=false;
  const help=found.length?'门牌坐标由街段号段估算，请确认实际入口。':reason;
  showResults([...found,...hits],'美国门牌核对','<p class="hint">'+help+'</p>'+searchMore);
}
function endPick(){
  picking=null;$('#picker').hidden=true;$body.classList.remove('picking');mapPin?.remove();mapPin=null;
}
function startPick(opts={index:'add'}){
  if(opts.index==='add'&&current.stops.length>=50)return toast('一条路线最多添加 50 个地点');
  picking={index:opts.index,asEnd:opts.asEnd,batch:opts.batch,prefill:$('#query')?.value.trim()||''};
  endSearch();hideMenu();$('#picker').hidden=false;$body.classList.add('picking');
  viewer.redraw();
}
function pickPoint(ll){
  const p={lat:+ll.lat.toFixed(6),lon:+ll.lng.toFixed(6)};
  if(!valid(p))return;
  const how=picking||{index:'add'};
  if(how.index==='add'&&current.stops.length>=50)return toast('一条路线最多添加 50 个地点');
  mapPin?.remove();
  mapPin=L.circleMarker([p.lat,p.lon],{radius:9,color:'#fff',fillColor:'#f6592e',fillOpacity:1,weight:3}).addTo(viewer.map);
  const name=(how.prefill&&!how.prefill.startsWith('http')?how.prefill:'')||'地图选点 '+(current.stops.length+1);
  let address='';
  promptText('确认地图选点',name,value=>usePoint({...p,name:value,sub:address||formatCoord(p),kind:'选点'},how),'给这个地点命名','<p>'+formatCoord(p)+'</p><p id="nearAddress" style="margin-bottom:12px">正在核对附近地址…</p>');
  const hint=$('#nearAddress'),box=$('#edittext');
  lookupPin(p).catch(()=>'').then(found=>{
    if(!hint.isConnected)return;
    address=found;hint.textContent=found?'附近 · '+found:'已使用选点坐标，可自行命名。';
    if(found&&!how.prefill&&box.value===name){box.value=found.split(', ')[0];box.select();}
  });
}
function usePoint(p,opts){
  if(!opts||!p||!valid(p))return;
  const {index,asEnd}=opts;
  if(index==='add'&&current.stops.length>=50)return toast('最多 50 个地点');
  if(p.kind==='坐标' && p.name===p.sub)p={...p,sub:'经纬度选点'};
  const pos=index==='firstEnd'||index==='firstStart'?0:index==='add'?current.stops.length-Number(!asEnd&&!current.loop&&current.stops.length>=2):index;
  endSearch();endPick();
  mutate(t=>{
    t.stops.splice(pos,typeof index==='string'?0:1,{...p});
    if((t.stops.length===1||index==='firstStart')&&t.name==='新路线'&&index!=='firstEnd')t.name=(p.city||p.name)+' 出发';
  });
  setSheet('default');
  const list=$('#itinerary'),el=$('#stops .row[data-id="'+pos+'"]');
  if(el && el.offsetTop+el.offsetHeight>list.clientHeight)list.scrollTop=el.offsetTop-list.clientHeight+el.offsetHeight+20;
  if(opts.batch && opts.batch.i+1<opts.batch.list.length){openSearch('add',{...opts.batch,i:opts.batch.i+1});return;}
  if(current.stops.length===1&&!current.loop)openSearch(index==='firstEnd'?'firstStart':'add');
}
function locate(choose=false){
  if(!navigator.geolocation)return toast('当前浏览器无法定位，请手动选点。');
  const ses=editing;
  toast('正在请求当前位置…');
  navigator.geolocation.getCurrentPosition(pos=>{
    $('#toast').hidden=true;
    const p={lat:pos.coords.latitude,lon:pos.coords.longitude,name:'我的位置'};
    if(choose){if(ses===editing)usePoint({...p,sub:formatCoord(p)},ses);}
    else {userPanned=true;viewer.locate(p);}
  },()=>toast('定位不可用，请检查浏览器权限或手动选点。'),{timeout:10000,maximumAge:60000});
}
function move(from,to,markManual=false){
  const n=current.stops.length;
  if(from===to||from<0||to<0||from>=n||to>=n)return;
  mutate(t=>{t.stops.splice(to,0,t.stops.splice(from,1)[0]);if(markManual)t.goal='manual';});
  if(markManual)toast('已保留手动顺序，可切回时间或距离优先。','撤销',undo);
}
function pointMenu(i,anchor,onMap=false){
  const p=current.stops[i],n=current.stops.length;
  if(!p)return;
  const heading='<div class="pophead">'+span(p.name,p.sub)+'</div>';
  showMenu(anchor,heading+
    (onMap?'':btn('focus','locate','在地图上查看'))+
    (i>0?btn('start','start','设为起点'):'')+
    (i!==n-1||current.loop?btn('end','flag',i===0?'终点也选这里':'设为终点'):'')+
    btn('replace','search','更换地点')+btn('rename','edit','修改地点名称')+btn('del','trash','移除地点','','style="color:#ce4222"'),a=>{
    if(a==='focus')focusStop(i);
    if(a==='replace')openSearch(i);
    if(a==='rename')promptText('修改地点名称',p.name,name=>mutate(t=>t.stops[i].name=name,false,false));
    if(a==='del'){mutate(t=>{t.stops.splice(i,1);if(!t.stops.length)t.loop=false;});toast('已移除 '+p.name,'撤销',undo);}
    if(a==='start')move(i,0);
    if(a==='end')mutate(t=>{if(i===0)t.loop=true;else{t.loop=false;t.stops.push(t.stops.splice(i,1)[0]);}});
  });
}

function library(){
  const line=(t,i,demo)=>'<div class="line '+(current.id===t.id?'current':'')+'">'+btn(demo?'example':'saved',t.mode==='car'?'car':'walk',t.name,summary(t),'data-i="'+i+'"')+(demo?'':'<button class="iconbtn" data-act="forget" data-i="'+i+'" aria-label="删除路线">'+icon('trash',17)+'</button>')+'</div>';
  dialog('我的路线','<p>在当前浏览器自动保存。编辑示例时会创建自己的副本。</p><div class="tracks">'+(state.trips.length?'<h3>已保存</h3>'+state.trips.map((t,i)=>line(t,i,false)).join(''):'')+'<h3>示例路线</h3>'+samples.map((t,i)=>line(t,i,true)).join('')+'</div><div class="dialog-actions"><button data-act="new" class="cta">'+icon('plus')+'新建路线</button></div>',(a,i)=>{
    if(a==='new')newTrip();
    if(a==='saved')activate(state.trips[i]);
    if(a==='example')activate(fromSample(samples[i]));
    if(a==='forget'){
      const t=state.trips[i];state.trips.splice(i,1);
      if(current===t)activate(state.trips[0]||fromSample(samples[0]));else persist();
      library();toast('已删除路线','撤销',()=>{state.trips.unshift(t);activate(t);});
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
  let html='<div class="cardtext">'+span(summary(current),goals[current.goal]+' · '+(road.exact===false?'近似优化 · ':'')+road.source)+'</div><div class="journey">';
  ps.forEach((p,i)=>{
    const far=road.snaps[i]>(current.mode==='car'?200:90);
    html+='<div class="line">'+step(i,stops.length,loop)+'<span class="words"><strong>'+esc(p.name)+'</strong>'+(far?'<small class="warn">距可通行道路约 '+dist(road.snaps[i])+'，请核对入口</small>':'')+'</span></div>';
    if(r[i])html+='<div class="leg">'+icon(current.mode==='car'?'car':'walk',16)+dist(r[i].distance)+' · '+time(r[i].duration)+'<a style="margin-left:auto" href="'+esc(google(ps.slice(i,i+2)))+'" target="_blank" rel="noopener" aria-label="Google Maps 分段导航">'+icon('navigation',16)+'</a></div>';
  });
  html+='</div><p style="margin-top:14px">预计用时不含停留时间或实时拥堵。请以现场通行情况为准。</p><div class="dialog-actions"><button class="cta" data-act="export">'+icon('share',18)+'导出路线与导航</button></div>';
  dialog('分段路程',html,a=>{if(a==='export')exportRoute();});
}
function downloadGPX(){
  const ps=itinerary();
  let xml='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Wayfold" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>'+esc(current.name)+'</name><desc>Route data © OpenStreetMap contributors</desc></metadata>';
  xml+=ps.map(p=>'<wpt lat="'+p.lat+'" lon="'+p.lon+'"><name>'+esc(p.name)+'</name></wpt>').join('');
  xml+='<rte><name>'+esc(current.name)+'</name>'+ps.map(p=>'<rtept lat="'+p.lat+'" lon="'+p.lon+'"><name>'+esc(p.name)+'</name></rtept>').join('')+'</rte>';
  if(current.road)xml+='<trk><name>'+esc(current.name)+'</name>'+current.road.shapes.map(s=>'<trkseg>'+decode(s).map(([y,x])=>'<trkpt lat="'+y+'" lon="'+x+'"/>').join('')+'</trkseg>').join('')+'</trk>';
  xml+='</gpx>';
  const url=URL.createObjectURL(new Blob([xml],{type:'application/gpx+xml'}));
  const a=document.createElement('a');a.href=url;a.download=current.name.replace(/[\\/:*?"<>|]/g,'_')+'.gpx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function copyItinerary(){
  const text=[current.name,summary(current),...itinerary().map((p,i)=>[String(i+1)+'. '+p.name,p.sub,formatCoord(p),current.road?.legs[i]?dist(current.road.legs[i].distance)+' · '+time(current.road.legs[i].duration):''].filter(Boolean).join('  '))].join('\n');
  try{await navigator.clipboard.writeText(text);toast('已复制行程');}
  catch{dialog('复制行程','<textarea readonly class="box" rows="12" style="width:100%">'+esc(text)+'</textarea>');$('#dialog textarea').select();}
}
function exportRoute(){
  const ps=itinerary(),max=mobile()?4:10;
  let links='';
  for(let i=0;i<ps.length-1;i+=max){
    const part=ps.slice(i,i+max+1);
    links+='<a class="menurow" href="'+esc(google(part))+'" target="_blank" rel="noopener">'+icon('navigation',20)+span((ps.length>max+1?'第 '+(Math.floor(i/max)+1)+' 段 · ':'')+'在 Google Maps 打开',part[0].name+' 至 '+part.at(-1).name)+'</a>';
  }
  dialog('导出路线与导航','<div class="cardtext">'+span(current.name,summary(current))+'</div>'+links+'<p>'+(ps.length>max+1?'为保留所有地点，已按导航上限分段。':'')+'Google Maps 会按当前顺序重新计算道路。'+(!current.road?'尚未自动规划，将使用列表中的顺序。':'')+'</p><div class="separate">'+btn('copy','copy','复制行程')+btn('link','route','复制地点链接','含地点与坐标，可在自己的其他设备导入')+btn('gpx','download','下载 GPX 文件',current.road?'包含地点和实际路线轨迹':'仅含当前地点和顺序')+'</div>',a=>{if(a==='gpx')downloadGPX();if(a==='copy')copyItinerary();if(a==='link')copyRouteLink();});
}
function about(){
  dialog('路线与地图数据','<p>搜索由 Photon 提供，更多地标和城市来自 Wikipedia 与 GeoNames（Open-Meteo）。公开记录可能遗漏新门店或入口。可粘贴坐标，或在地图选点后自定义名称。</p>'+
  '<p id="fresh"></p><h3>如何规划</h3><p>首尾固定，最多输入 50 个地点。中间地点不超过 16 个时精确计算访问顺序，更多时采用近似优化。距离优先比较路网服务返回的各段推荐路线里程。公共服务有时会限制范围或请求频率。</p>'+
  '<h3>数据来源与隐私</h3><p>路线存在当前浏览器。在线搜索会将查询词和附近参考位置发给地点服务，规划时将地点坐标发给 OSRM 或 Valhalla。底图请求会包含当前地图区域。仅在点击核对美国门牌后，完整地址才会提交给美国人口普查局。该服务按号段估算位置。请避免输入敏感信息。</p>'+
  '<p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> · <a href="https://project-osrm.org/" target="_blank">OSRM</a> · <a href="https://www.fossgis.de/" target="_blank">FOSSGIS</a> · <a href="https://open-meteo.com/" target="_blank">Open-Meteo</a> · <a href="https://www.geonames.org/" target="_blank">GeoNames</a> · <a href="https://geocoding.geo.census.gov/" target="_blank">U.S. Census</a></p>');
  const line=$('#fresh');
  getJSON('https://photon.komoot.io/status',undefined,4800).then(d=>{
    if(d.import_date)line.textContent='Photon 地点数据日期为 '+d.import_date.slice(0,10)+'，不同地点的更新速度各异。';
  }).catch(()=>{line.textContent='暂时无法读取地点库的更新日期。';});
}
function more(anchor){
  showMenu(anchor,btn('saved','folder','我的路线')+btn('rename','edit','重命名路线')+
    (current.stops.length>1?btn('flip','swap',current.loop?'反向走环线':'交换起点和终点'):'')+
    (previous?btn('undo','undo','撤销上一步'):'')+
    btn('units','ruler',state.units==='km'?'切换为英里':'切换为公里')+
    btn('about','info','路线与地图数据'),a=>{
      if(a==='saved')library();
      if(a==='rename')renameTrip();
      if(a==='flip')mutate(t=>{if(t.loop)t.stops=[t.stops[0],...t.stops.slice(1).reverse()];else t.stops.reverse();});
      if(a==='undo')undo();
      if(a==='units'){state.units=state.units==='km'?'mi':'km';persist();render(false);}
      if(a==='about')about();
    });
}
function renameTrip(){promptText('路线名称',current.name,name=>mutate(t=>t.name=name,false,false));}
function goalMenu(anchor){
  showMenu(anchor,Object.entries(goals).map(([k,v])=>btn(k,k==='manual'?'grip':k==='distance'?'ruler':'clock',v,k==='manual'?'保留你排好的先后顺序':k==='duration'?'优先节省路上时间':'优先减少推荐路段的总里程')).join(''),a=>{
    if(a!==current.goal)mutate(t=>t.goal=a);
  });
  $('[data-act="'+current.goal+'"]',$('#popover')).classList.add('active');
}
function layerMenu(anchor){
  showMenu(anchor,btn('paper','map','米白底图')+btn('street','layers','标准街道图')+btn('units','ruler',state.units==='km'?'切换为英里':'切换为公里')+btn('about','info','地图数据'),a=>{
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
    case 'fit':viewer.fit();break;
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
    const controls=$$('#dialog button,#dialog input,#dialog a,#dialog textarea');
    if(e.shiftKey && e.target===controls[0]){e.preventDefault();controls.at(-1)?.focus();}
    else if(!e.shiftKey && e.target===controls.at(-1)){e.preventDefault();controls[0]?.focus();}
  }
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    const d=e.key==='ArrowUp'?-1:1;
    if(e.target.classList.contains('grip')){
      e.preventDefault();const i=Number(e.target.dataset.i);
      move(i,i+d,true);$('.grip[data-i="'+(i+d)+'"]')?.focus();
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
  const rows=$$('#stops .row').slice(0,current.stops.length),pos=rows[0].getBoundingClientRect();
  const to=Math.max(0,Math.min(rows.length-1,Math.floor((e.clientY-pos.top)/pos.height)));
  drag.to=to;rows.forEach((r,i)=>{r.classList.toggle('target',i===to);r.classList.toggle('dragging',i===drag.from);});
});
document.addEventListener('pointerup',e=>{
  if(e.target.closest('#handle')&&handleY){
    const delta=e.clientY-handleY.y;
    handleY.moved=Math.abs(delta)>15;
    if(handleY.moved)setSheet(delta>0?($body.classList.contains('expanded')?'default':'collapsed'):($body.classList.contains('collapsed')?'default':'expanded'));
  }
  if(drag){
    $$('.target,.dragging').forEach(r=>r.classList.remove('target','dragging'));move(drag.from,drag.to,true);drag=null;
  }
});
document.addEventListener('pointercancel',()=>{drag=null;handleY=null;$$('.target,.dragging').forEach(r=>r.classList.remove('target','dragging'));});

import {pack,unpack} from './transfer.js';
async function copyRouteLink(){
  const url=location.origin+location.pathname+pack(current);
  try{await navigator.clipboard.writeText(url);toast('已复制地点链接。用同一账号在另一台设备打开。');}
  catch{dialog('复制地点链接','<textarea readonly class="box" rows="5" style="width:100%">'+esc(url)+'</textarea>');$('#dialog textarea').select();}
}
function receiveLink(){
  if(!location.hash.startsWith('#trip='))return;
  const hash=location.hash;
  history.replaceState(null,'',location.pathname+location.search);
  try{
    const t=unpack(hash);
    dialog('导入地点清单','<div class="cardtext">'+span(t.name,summary(t))+'</div><p>'+esc(t.stops.map(p=>p.name).join(' · '))+'</p><div class="dialog-actions"><button class="secondary" data-act="close">取消</button><button data-act="import" class="cta">导入并规划</button></div>',a=>{
      if(a==='import'){activate({...t,id:uid()});run();}
    });
  }catch{toast('地点链接不完整，请重新复制。');}
}
window.addEventListener('hashchange',receiveLink);receiveLink();
