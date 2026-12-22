// Stays and clock settings use minutes. Road legs and all accumulated costs use seconds.
// New trips and legacy links keep one day. Zero is an explicit opt-in to Auto.
export const defaults = {count:1,start:540,finish:990};
export const settings = t => ({...defaults,...t.days});
const minutes = {
  酒店:0,汽车旅馆:0,青旅:0,民宿:0,车站:0,机场:0,停车场:0,公交站:0,入口:0,站台:0,
  观景点:30,地标:45,纪念碑:25,纪念地:30,公园:60,山峰:60,博物馆:150,画廊:75,
  咖啡店:30,餐厅:60,快餐:30,酒吧:60,商场:60,商店:30,超市:30,景点:60,
  城市:90,城镇:60,村庄:45,大学:60
};
export const defaultStay = p => Object.hasOwn(minutes,p.kind) ? minutes[p.kind] : 45;
export const stay = p => p.stay ?? defaultStay(p);
export const dayColor = d => ['#da4825','#236ac1','#138069','#8c51af','#b5710b','#ab3866','#367b94','#668030'][d-1]
  || 'hsl('+Math.round((d*137.508)%360)+' 65% 38%)';
export const clock = min => [Math.floor(min/60)%24,min%60].map(x=>String(x).padStart(2,'0')).join(':');

// Zero-minute endpoints are transit, unless the user marks them as visits.
function range(stops,loop) {
  const transit = p => !stay(p) && !p.anchor && !p.day;
  const lo = +transit(stops[0]), hi = stops.length - +(!loop && transit(stops.at(-1)));
  return hi<=lo ? [0,1] : [lo,hi];
}
export const maxDays = t => {
  if(t.stops.length<2) return 1;
  const [lo,hi]=range(t.stops,t.loop);
  return hi-lo;
};

// Exact contiguous split for the given order. Each incoming leg belongs to the
// arrival day. The final trip home is billed once, without a second visit.
// Precompute valid spans in O(n²). D layers allow fixed counts and day locks.
export function split(stops, travel, loop, options = defaults) {
  const n=stops.length;
  if(n<2 || travel.length!==n-1+Number(loop) || travel.some(v=>!Number.isFinite(v)||v<0))return null;
  const {count,start,finish}=options, limit=(finish-start)*60;
  const [lo,hi]=range(stops,loop), m=hi-lo;
  if(count>m)return null;
  const move = Float64Array.from(stops,(_,i)=>i ? travel[i-1] : 0);
  if(loop)move[n-1]+=travel[n-1];
  const sums=new Float64Array(n+1), driving=new Float64Array(n+1);
  for(let i=0;i<n;i++){
    sums[i+1]=sums[i]+move[i]+60*stay(stops[i]);
    driving[i+1]=driving[i]+move[i];
  }
  const edge = i=>i===0?0:i===m?n:lo+i;
  const spans=Array.from({length:m+1},()=>[]);
  for(let a=0;a<m;a++){
    let lock=0;
    for(let b=a+1;b<=m;b++){
      const p=stops[lo+b-1];
      if((p.anchor==='first' && b>a+1) || (lock && p.day && lock!==p.day)) break;
      lock=p.day||lock;
      spans[b].push({a,lock,seconds:sums[edge(b)]-sums[edge(a)]});
      if(p.anchor==='last')break;
    }
  }
  const dp=[[{peak:0,variance:0}]];
  let winner;
  for(let d=1;d<=(count||m);d++){
    const layer=dp[d]=[];
    for(let b=d;b<=m;b++){
      for(const {a,lock,seconds} of spans[b]){
        const prev=dp[d-1][a];
        if(!prev || (lock && lock!==d))continue;
        const peak=Math.max(prev.peak,seconds), variance=prev.variance+seconds*seconds;
        if(!layer[b] || peak<layer[b].peak || (peak===layer[b].peak && variance<layer[b].variance))
          layer[b]={a,peak,variance};
      }
    }
    if(!layer[m] || (count && d!==count))continue;
    const peak=layer[m].peak;
    if(!winner || peak<winner.peak)winner={d,peak};
    if(peak<=limit)break;
  }
  if(!winner)return null;
  const days=[],of=[],legs=[];
  for(let d=winner.d,b=m;d>0;d--){
    const {a}=dp[d][b], from=edge(a), to=edge(b);
    const duration=sums[to]-sums[from], drive=driving[to]-driving[from];
    const over=Math.max(0,Math.ceil((duration-limit)/60));
    days.unshift({d,from,to,duration,drive,over,arrive:start+Math.ceil(duration/60)});
    for(let i=from;i<to;i++){of[i]=d;if(i)legs[i-1]=d;}
    b=a;
  }
  if(loop)legs[n-1]=winner.d;
  return {days,of,legs,peak:winner.peak,overflow:Math.max(0,winner.peak-limit)};
}
export function schedule(t,options=settings(t)) {
  return t.road && split(t.stops,t.road.legs.map(l=>l.duration),t.loop,options);
}

// Quote the current road legs without changing the route, requesting a
// new matrix or saving anything. The user can apply this exact partition.
export function suggestion(t,plan) {
  const opts=settings(t);
  if(opts.count!==1 || !plan?.overflow)return null;
  const alternative=schedule(t,{...opts,count:0});
  return alternative?.days.length>1 ? alternative : null;
}
