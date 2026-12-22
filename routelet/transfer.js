import {settings,stay} from './days.js';
import {tr} from './i18n.js';
// A fragment keeps the list out of the site's HTTP requests. It is portable
// between browsers with access to the site, not encrypted or a live sync.
export function pack(trip){
  const raw=JSON.stringify([trip.name.slice(0,120),trip.mode,trip.goal,trip.loop,trip.stops.map(p=>[p.name.slice(0,120),Math.round(p.lat*1e6),Math.round(p.lon*1e6),stay(p),p.anchor||'',p.day||0,p.kind||'']),settings(trip)]);
  const data=new TextEncoder().encode(raw);
  return '#trip='+btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function unpack(hash){
  if(!hash.startsWith('#trip=') || hash.length>32000)throw Error(tr('无效的地点清单','Invalid place list'));
  const data=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'));
  const raw=new TextDecoder().decode(Uint8Array.from(data,c=>c.charCodeAt(0)));
  const [name,mode,goal,loop,items,days]=JSON.parse(raw);
  if(typeof name!=='string'||name.length>120||!['car','foot'].includes(mode)||!['distance','duration','manual'].includes(goal)||typeof loop!=='boolean'||!Array.isArray(items)||items.length<2||items.length>50)throw Error(tr('地点清单不完整','The place list is incomplete'));
  const between=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
  const invalid=()=>Error(tr('分天信息有误','Invalid day settings'));
  if(days!==undefined && (!days || !between(days.count,50)||!between(days.start,1439)||!between(days.finish,1439)||days.finish<=days.start))throw invalid();
  const stops=items.map(([name,y,x,stay,anchor='',day=0,kind=''])=>{
    if(stay!==undefined && !between(stay,1440) || !['','first','last'].includes(anchor) || !between(day,50) || typeof kind!=='string' || kind.length>32)throw invalid();
    if(typeof name!=='string'||!name||name.length>120||!Number.isInteger(y)||!Number.isInteger(x)||Math.abs(y)>85051000||Math.abs(x)>180000000)throw Error(tr('地点信息有误','A place in the list is invalid'));
    const lon=x/1e6,lat=y/1e6;
    return {name,lon,lat,stay,anchor,day,kind,sub:lat.toFixed(5)+', '+lon.toFixed(5)};
  });
  return {name,mode,goal,loop,stops,road:null,days:days&&{count:days.count,start:days.start,finish:days.finish}};
}
