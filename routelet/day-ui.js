import {tr} from './i18n.js';
import {icon,esc,$,$$} from './icons.js?v=days2';
import {stay,defaultStay,clock,maxDays,settings,dayColor,suggestion} from './days.js';

export const dayName=d=>tr('第 '+d+' 天','Day '+d);
export const lengthText=n=>tr(n+' 天',n+(n===1?' day':' days'));
export const mins=m=>tr(m+' 分',''+m+'m');
export const durationText=seconds=>{
  const m=Math.ceil(seconds/60);
  return m<60?mins(m):Math.floor(m/60)+tr(' 小时','h')+(m%60?' '+mins(m%60):'');
};
const endTime=d=>clock(d.arrive)+(d.arrive>=1440?' +'+Math.floor(d.arrive/1440):'');
const detail=tr('跨天车程或步行计入次日。每天从前一站继续，未计住宿绕行、用餐、营业时间和实时路况。','Each day continues from the previous stop. Transfers count on arrival day. Hotel detours, meals, opening hours and live traffic are excluded.');
export function timeBadge(p,i){
  const text=[p.day?'D'+p.day:'',p.anchor==='first'?tr('首','1st'):p.anchor==='last'?tr('末','Last'):'',mins(stay(p))].filter(Boolean);
  return '<button class="stay" data-act="stay" data-i="'+i+'" title="'+tr('停留时间与分天','Visit time and day')+'" aria-label="'+esc(p.name)+' · '+tr('停留时间与分天','Visit time and day')+' · '+text.join(' ')+'">'+(text.length>1?'<small>'+text.slice(0,-1).join(' ')+'</small>':'')+text.at(-1)+'</button>';
}
export function dayBar(t,plan){
  const prefs=settings(t),n=prefs.count||plan?.days.length;
  if(plan?.days.length===1 || (!t.road && n===1)){
    if(!plan?.overflow)return '';
    const proposal=suggestion(t,plan);
    const days=proposal?.days.length;
    const message=!proposal?tr('超出预算 ','Over budget by ')+durationText(plan.overflow)
      :proposal.overflow?tr('分成 '+days+' 天仍有超时',days+' days still run late')
      :tr('约需 '+days+' 天，要按天拆分吗？','About '+days+' days. Split the trip?');
    const action=proposal?'<button data-act="splitDays" data-i="'+days+'">'+tr('拆分','Split')+'</button>'
      :'<button data-act="days">'+tr('调整时间','Edit hours')+'</button>';
    return '<div class="day-suggestion" role="status"><span>'+message+'</span>'+action+
      '<button data-act="dismissDays" aria-label="'+tr('保留一天','Keep one day')+'">'+icon('x',15)+'</button></div>';
  }
  const label=prefs.count?lengthText(n):tr('自动','Auto')+(n?' · '+lengthText(n):'');
  const error=t.road&&!plan;
  const over=plan?.overflow>0;
  const warning=error?tr('约束冲突，请重排','Check constraints'):over?(t.road.estimated?tr('超时 · 无轨迹','Late · No track'):tr('超时','Over time')):t.road?.estimated?tr('估算 · 无轨迹','Estimates only'):'';
  return '<button data-act="days" id="daySettings">'+icon('calendar',16)+'<strong>'+label+'</strong><span class="'+(warning?'over':'')+'">'+(warning||clock(prefs.start)+' – '+clock(prefs.finish))+'</span>'+icon('down',14)+'</button>';
}
export function groupHtml(block,items,collapsed){
  const {d,over,duration}=block;
  const end=over?'<b class="over">+'+mins(over)+'</b>':endTime(block);
  return '<section class="daygroup" data-day="'+d+'" style="--day:'+dayColor(d)+'"><div class="dayhead"><button class="fold" data-act="fold" data-i="'+d+'" aria-expanded="'+!collapsed+'">'+icon(collapsed?'right':'down',15)+'<strong>'+dayName(d)+'</strong><span>'+durationText(duration)+' · '+end+'</span></button><button data-act="viewDay" data-i="'+d+'" aria-label="'+tr('地图显示','Show on map · ')+dayName(d)+'" title="'+tr('聚焦当天，再次点击恢复全程','Focus day or show all')+'">'+icon('fit',16)+'</button></div><div class="daylist" '+(collapsed?'hidden':'')+'>'+items+'</div></section>';
}
export const dayHeading=b=>'<h3 style="color:'+dayColor(b.d)+'">'+dayName(b.d)+' · '+durationText(b.duration)+' · '+endTime(b)+(b.over?' (+'+mins(b.over)+')':'')+'</h3>';
export const assumptions=()=>'<p>'+detail+'</p>';
const actions='<p class="over" id="dayError" role="alert"></p><div class="dialog-actions"><button data-act="close" class="secondary">'+tr('取消','Cancel')+'</button><button class="cta" data-act="save">'+tr('应用','Apply')+'</button></div>';
function error(message){$('#dayError').textContent=message;}
function refresh(count){
  $('#daysNow').textContent=lengthText(count);
  $('[data-act="decrease"]').disabled=count<=1;
}
export function daysDialog(t,plan,dialog,apply){
  const opts=settings(t), limit=maxDays(t), pinned=t.stops.some(p=>p.day);
  let count=opts.count||plan?.days.length||1,auto=!opts.count;
  const html='<div class="day-form"><label>'+tr('出行天数','Trip length')+'</label><div class="day-count"><button data-act="autoDays">'+tr('自动推荐','Auto')+'</button><button data-act="decrease" aria-label="'+tr('减少一天','One day less')+'">'+icon('minus')+'</button><button data-act="manualDays" id="daysNow"></button><button data-act="increase" aria-label="'+tr('增加一天','One more day')+'">'+icon('plus')+'</button></div>'+
    '<div class="time-pair"><label>'+tr('每天出发','Daily start')+'<input type="time" id="startAt" value="'+clock(opts.start)+'"></label><label>'+tr('最晚结束','Finish by')+'<input id="endAt" type="time" value="'+clock(opts.finish)+'"></label></div>'+
    (pinned?'<label class="unlock"><input type="checkbox" id="unlock"> '+tr('解除指定日期，保留首末站','Clear day pins, keep first/last stops')+'</label>':'')+
    '<p>'+tr('自动模式按当前停留和路程选天数。手动模式会标出超时，红色的天数需要调整。','Auto uses travel and visit times to suggest a length. In manual mode, check days marked in red.')+'</p>'+assumptions()+actions+'</div>';
  function update(){
    refresh(count);
    $('[data-act="increase"]').disabled=count>=50 || (count>=limit && t.stops.length>=2);
    $('[data-act="autoDays"]').setAttribute('aria-pressed',auto);
    $('#daysNow').setAttribute('aria-pressed',!auto);
  }
  dialog(tr('分天设置','Trip days'),html,a=>{
    if(a==='autoDays')auto=true;
    if(a==='manualDays')auto=false;
    if(a==='increase'||a==='decrease'){auto=false; count+=a==='increase'?1:-1;}
    if(a==='save'){
      const start=$('#startAt').valueAsNumber/60000, finish=$('#endAt').valueAsNumber/60000;
      if(!(finish>start))return error(tr('结束时间须晚于出发时间','Choose a finish time after departure.'));
      if(!auto&&count>limit&&t.stops.length>=2)return error(tr('请减少天数或增加停留点。','Choose fewer days or add visits.'));
      const clear=$('#unlock')?.checked;
      if(!auto&&!clear&&t.stops.some(p=>p.day>count))return error(tr('有地点指定在更晚的日期，请先解除指定。','Clear later day pins before shortening the trip.'));
      return apply(q=>{q.days={count:auto?0:count,start,finish};if(clear)q.stops.forEach(p=>delete p.day);});
    }
    update();
  });
  update();
}
export function visitDialog(t,i,dialog,apply){
  const p=t.stops[i], cap=i===0?1:settings(t).count||maxDays({...t,stops:t.stops.map((q,j)=>i===j?{...q,day:1}:q)});
  const choices=Array.from({length:Math.max(cap,p.day||1)},(_,n)=>'<option value="'+(n+1)+'">'+dayName(n+1)+'</option>').join('');
  const html='<div class="day-form"><label>'+tr('停留时间（分钟）','Visit length (minutes)')+'<input id="minutes" type="number" step="1" min="0" max="1440" inputmode="numeric" value="'+stay(p)+'"></label>'+
    '<button class="reset-time" data-act="resetStay">'+tr('恢复默认','Reset')+' · '+mins(defaultStay(p))+'</button>'+
    '<div class="time-pair"><label>'+tr('当天顺序','Within the day')+'<select id="anchor"><option value="">'+tr('不限','Any position')+'</option><option value="first">'+tr('当天第一站','First stop')+'</option><option value="last">'+tr('当天最后一站','Last stop')+'</option></select></label>'+
    '<label>'+tr('指定日期','Pin to day')+'<select id="assigned"><option value="0">'+tr('自动安排','Any day')+'</option>'+choices+'</select></label></div>'+
    '<p>'+tr('首末站限制游玩顺序，不保证日出、日落或预约时间。零停留的起终点默认只作接送。','First and last set visit order only. Check sunrise, sunset and bookings separately. Zero-minute endpoints count as transfers.')+'</p>'+actions+'</div>';
  dialog(p.name,html,a=>{
    if(a==='resetStay')$('#minutes').value=defaultStay(p);
    if(a!=='save')return;
    const m=$('#minutes').valueAsNumber, day=+$('#assigned').value, anchor=$('#anchor').value;
    if(!Number.isInteger(m)||m<0||m>1440)return error(tr('请填 0 到 1440 的整数。','Enter whole minutes from 0 to 1440.'));
    if(day && i===0 && day!==1)return error(tr('起点只能在第一天。','The start must be on day one.'));
    if(day&&!t.loop&&i===t.stops.length-1&&settings(t).count&&day!==settings(t).count)return error(tr('终点只能在最后一天。','The destination must be on the last day.'));
    if(day&&anchor&&t.stops.some((q,j)=>i!==j&&q.day===day&&q.anchor===anchor))return error(tr('当天已经有相同的首末站标记。','This day already has that first or last stop.'));
    apply(q=>Object.assign(q.stops[i],{stay:m,day,anchor}));
  });
  $('#assigned').value=p.day||0; $('#anchor').value=p.anchor||'';
}
