import {solveTrip} from './worker.js';
import {settings,schedule} from './days.js';
import samples from './examples.js';
import {tr,lang} from './i18n.js';

export const xy=p=>Number(p.lon.toFixed(6))+','+Number(p.lat.toFixed(6));
export const routeKey=(ps,mode)=>mode+':'+ps.map(xy).join(';');
export const geoDistance=(a,b)=>12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin((b.lat-a.lat)*Math.PI/360)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin((b.lon-a.lon)*Math.PI/360)**2)));
const delay=ms=>new Promise(res=>setTimeout(res,ms));
const cache=new Map(), gates=new Map();
export function seed(key,value,age=3.6e6){
  if(cache.size>120) cache.delete(cache.keys().next().value);
  cache.set(key,{value,expiry:Date.now()+age});
}
function read(key){const hit=cache.get(key);if(hit && hit.expiry>Date.now())return hit.value;}
export async function getJSON(url,signal,timeout=9500,interval=0){
  const hit=read(url);if(hit)return hit;
  const host=new URL(url).hostname;
  if(interval){
    const start=Math.max(gates.get(host)||0,Date.now());gates.set(host,start+interval);
    if(start>Date.now())await delay(start-Date.now());
  }
  signal?.throwIfAborted();
  const ctl=new AbortController(),abort=()=>ctl.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,timeout);
  try {
    const r=await fetch(url,{signal:ctl.signal,referrerPolicy:'strict-origin-when-cross-origin',credentials:'omit'});
    if(!r.ok)throw Error('HTTP '+r.status);
    const data=await r.json();
    seed(url,data,10*60*1000);
    return data;
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}

export function decode(s) {
  const points=[]; let x=0,y=0,i=0;
  function next() {
    let n=0, shift=0, b;
    do {
      if(i>=s.length||shift>30)throw Error(tr('无效的路网数据','Invalid road network data'));
      b=s.charCodeAt(i++)-63; n|=(b&31)<<shift;shift+=5;
    } while(b>=32);
    return (n&1)?~(n>>1):n>>1;
  }
  while(i<s.length){y+=next();x+=next();points.push([y/1e6,x/1e6]);}
  return points;
}

// OSRM supplies one polyline for the entire trip. Split at the nearest
// waypoint along the expected cumulative road length, including repeat
// visits to a coordinate. Valhalla already supplies one shape per leg.
export function legPaths(road,stops){
  if(!road?.shapes.length)return [];
  const paths=road.shapes.map(decode), n=road.legs.length;
  if(paths.length===n)return paths;
  const line=paths.flat(), along=[0], pieces=[];
  const point=i=>({lat:line[i][0],lon:line[i][1]});
  for(let i=1;i<line.length;i++)along.push(along[i-1]+geoDistance(point(i-1),point(i)));
  const total=road.legs.reduce((t,l)=>t+l.distance,0);
  let left=0,meters=0;
  for(let i=0;i<n-1;i++){
    meters+=road.legs[i].distance;
    const expected=meters/Math.max(total,1)*along.at(-1);
    let best=Infinity,right=left;
    for(let j=left;j<line.length;j++){
      const diff=Math.abs(along[j]-expected);
      if(along[j]>expected&&diff*.2>best)break;
      const score=geoDistance(point(j),stops[i+1])+diff*.2;
      if(score<best){best=score;right=j;}
    }
    pieces.push(line.slice(left,right+1));
    left=right;
  }
  pieces.push(line.slice(left));
  return pieces;
}
function solve(costs,loop,signal,params){
  if(typeof Worker==='undefined')return solveTrip(costs,loop,params);
  return new Promise((resolve,reject)=>{
    let w;
    function clean(){w?.terminate();signal?.removeEventListener('abort',cancel);}
    function cancel(){clean();reject(new DOMException('Cancelled','AbortError'));}
    function fallback(){clean();try{resolve(solveTrip(costs,loop,params));}catch(e){reject(e);}}
    if(signal?.aborted)return cancel();
    try{
      w=new Worker(new URL('./worker.js',import.meta.url),{type:'module',name:'lang:'+lang});
      signal?.addEventListener('abort',cancel,{once:true});
      w.onmessage=({data})=>{clean();if(data.error)reject(Error(data.error));else resolve(data);};
      w.onerror=e=>{e.preventDefault();fallback();};
      w.postMessage({costs,loop,params});
    }catch{fallback();}
  });
}
const serviceHost=(mode,backup)=>backup?'https://router.project-osrm.org':'https://routing.openstreetmap.de/routed-'+mode;
const timeLimit=15000;
const vv=(ps,mode,table)=>{
  const v=ps.map(p=>({lon:+p.lon.toFixed(6),lat:+p.lat.toFixed(6)}));
  let params=table?{sources:v,targets:v}:{locations:v,directions_type:'none'};
  params.costing=mode==='car'?'auto':'pedestrian';params.units='kilometers';
  return 'https://valhalla1.openstreetmap.de/'+(table?'sources_to_targets':'route')+'?json='+encodeURIComponent(JSON.stringify(params));
};
async function fromProvider(ps,mode,table,provider,signal) {
  const val=provider==='Valhalla';
  const url=val?vv(ps,mode,table):serviceHost(mode,provider==='OSRM Project')+'/'+(table?'table':'route')+'/v1/driving/'+ps.map(xy).join(';')+'?'+(table?'annotations=duration,distance':'overview=full&geometries=polyline6&steps=false&continue_straight=false');
  const d=await getJSON(url,signal,timeLimit,1100);
  if(table) {
    let durations=d.durations,distances=d.distances;
    if(val){
      durations=d.sources_to_targets.map(r=>r.map(l=>l.time));
      distances=d.sources_to_targets.map(r=>r.map(l=>l.distance==null?null:l.distance*1000));
    }
    if(![durations,distances].every(m=>m?.length===ps.length && m.every(r=>r.length===ps.length)))throw Error('matrix');
    return {durations,distances,source:provider};
  }
  const route=val?d.trip:d.routes?.[0];
  if(!route?.legs || route.legs.length!==ps.length-1) throw Error('legs');
  const legs=route.legs.map(l=>val?{distance:l.summary.length*1000,duration:l.summary.time}:{distance:l.distance,duration:l.duration});
  const shapes=val?route.legs.map(l=>l.shape):[route.geometry];
  if(!legs.every(l=>Number.isFinite(l.distance)&&Number.isFinite(l.duration))||!shapes.every(s=>s && decode(s).length>0)) throw Error('geometry');
  const snaps=val?shapes.map((s,i)=>{
    const [lat,lon]=decode(s)[0];return Math.round(geoDistance(ps[i],{lat,lon}));
  }):d.waypoints.map(w=>Math.round(w.distance));
  if(val){
    const [lat,lon]=decode(shapes.at(-1)).at(-1);
    snaps.push(Math.round(geoDistance(ps.at(-1),{lat,lon})));
  }
  return {shapes,legs,snaps,source:provider};
}
// Reuse matrices and geometry only for the matching mode and exact coordinates.
// A different order must obtain its own geometry, never reuse an old path.
function exampleData(ps,mode,table){
  for(const t of samples){
    if(t.mode!==mode)continue;
    const ids=ps.map(p=>t.stops.findIndex(q=>xy(q)===xy(p)));
    if(ids.includes(-1))continue;
    if(table){
      const sub=m=>ids.map(i=>ids.map(j=>m[i][j]));
      return {durations:sub(t.matrix.durations),distances:sub(t.matrix.distances),source:t.road.source};
    }
    const route=t.loop?[...t.stops,t.stops[0]]:t.stops;
    if(routeKey(route,mode)===routeKey(ps,mode))return t.road;
  }
}
async function request(ps,mode,table,signal,report,prefer){
  const key=(table?'matrix':'road')+routeKey(ps,mode);
  if(read(key))return read(key);
  const sample=exampleData(ps,mode,table);
  if(sample)return sample;
  const list=mode==='foot'?['OSRM','Valhalla']:['OSRM','OSRM Project','Valhalla'];
  if(prefer && list.includes(prefer))list.unshift(...list.splice(list.indexOf(prefer),1));
  for(const [i,provider] of list.entries()){
    if(i)report(tr('正在尝试备用路网…','Trying a backup router…'));
    try {
      const response=await fromProvider(ps,mode,table,provider,signal);
      seed(key,response);return response;
    }catch{signal?.throwIfAborted();}
  }
  throw Error(tr('未能取得完整的','Could not get a complete ')+(mode==='foot'?tr('步行','walking'):tr('驾车','driving'))+tr('路线。请检查网络、出入口或跨海地点后重试。',' route. Check your connection, entrances, or stops across water, then retry.'));
}
export function conflict(){
  return Error(tr('找不到满足分天约束的顺序。请检查指定日期、首末站、天数或手动顺序。','No split found. Check pinned days, first/last stops, day count or manual order.'));
}
export async function plan(trip,signal,report){
  const {mode,goal,stops,loop}=trip;
  let order=stops.map((_,i)=>i),exact=null,source,matrix;
  if(loop) order.push(0);
  if(goal!=='manual' && order.length>3){
    report(tr('正在计算站间路程…','Measuring distances between stops…'));
    matrix=await request(stops,mode,true,signal,report);
    source=matrix.source;
    const costs=matrix[goal+'s'];
    report(tr('正在优化途经顺序…','Optimizing stop order…'));
    const r=await solve(costs,loop,signal,{stops,loop,durations:matrix.durations,options:settings(trip)});
    if(!r.order)throw conflict();
    order=r.order;exact=r.exact;
  }
  signal.throwIfAborted();
  const ps=order.map(i=>stops[i]);
  report(tr('正在生成道路路线…','Building road route…'));
  let road;
  try{road=await request(ps,mode,false,signal,report,source);}
  catch(e){
    if(signal.aborted)throw e;
    if(ps.length<=20){
      // A table is enough for a time estimate, never for drawing a road.
      matrix??=exampleData(stops,mode,true);
      if(!matrix)throw e;
      source=matrix.source;
      const legs=order.slice(1).map((j,i)=>({duration:matrix.durations[order[i]][j],distance:matrix.distances[order[i]][j]}));
      if(!legs.every(l=>Number.isFinite(l.duration)&&Number.isFinite(l.distance)))throw e;
      road={legs,shapes:[],snaps:[],source,estimated:true};
    }else{
      const parts=[];
      for(let i=0;i<ps.length-1;i+=16){
        report(tr('正在生成第 ','Building part ')+(parts.length+1)+tr(' 段路线…',' of the route…'));
        parts.push(await request(ps.slice(i,i+17),mode,false,signal,report,source));
      }
      road={legs:parts.flatMap(r=>r.legs),shapes:parts.flatMap(r=>r.shapes),snaps:parts.flatMap((r,i)=>r.snaps.slice(i?1:0)),source:[...new Set(parts.map(p=>p.source))].join(' / ')};
    }
  }
  const tooFar=road.snaps.findIndex(d=>d>(mode==='car'?3000:800));
  if(tooFar>=0)throw Error(tr('「','“')+ps[tooFar].name+tr('」离可通行道路太远，请改选附近的入口或停车场。','” is too far from a drivable road. Choose a nearby entrance or parking lot.'));
  if(road.legs.every(l=>!l.distance))throw Error(tr('所有地点都落在同一个路口，请检查地点或拉开距离。','All places fall on the same intersection. Check the places or spread them out.'));
  const result={stops:loop?ps.slice(0,-1):ps,road:{...road,exact,created:Date.now()}};
  if(!schedule({...trip,...result}))throw conflict();
  return result;
}

export function parsePlace(input){
  let text=input.trim();
  try{text=decodeURIComponent(text);}catch{}
  const m=text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i)
    ||text.match(/(?:^|[?&](?:q|ll|sll|query|destination|center|coordinate)=|geo:)\s*(-?\d{1,2}(?:\.\d+)?)\s*[,，]\s*(-?\d{1,3}(?:\.\d+)?)(?:$|[?&#\s(])/i)
    ||text.match(/\/maps\/place\/(-?\d{1,2}\.\d+),\+?(-?\d{1,3}\.\d+)/i);
  if(!m || Math.abs(+m[1])>85.0511 || Math.abs(+m[2])>180)return null;
  let name=text.match(/\/place\/([^/?#]+)/)?.[1]?.replace(/\+/g,' ');
  if(name && /^[-.\d]/.test(name))name='';
  const ll=(+m[1]).toFixed(5)+', '+(+m[2]).toFixed(5);
  return {name:name || ll,lat:+m[1],lon:+m[2],sub:ll,kind:'坐标'};
}
const kindNames={national_park:'公园',artwork:'地标',historic:'地标',picnic_site:'观景点',hotel:'酒店',motel:'汽车旅馆',guest_house:'民宿',hostel:'青旅',restaurant:'餐厅',cafe:'咖啡店',bar:'酒吧',museum:'博物馆',gallery:'画廊',park:'公园',aerodrome:'机场',station:'车站',parking:'停车场',bus_stop:'公交站',bicycle_rental:'单车站',viewpoint:'观景点',attraction:'景点',city:'城市',town:'城镇',village:'村庄',house:'地址',street:'街道',hospital:'医院',supermarket:'超市',university:'大学',mall:'商场',fast_food:'快餐',pub:'酒吧',tourism:'景点',shop:'商店',peak:'山峰',entrance:'入口',platform:'站台',district:'地区',locality:'地名',memorial:'纪念地',monument:'纪念碑',airport:'机场'};
const join=items=>[...new Set(items.filter(Boolean))].join(', ');
export async function photon(query,near,signal){
  const qs=new URLSearchParams({q:query,limit:12});
  if(!/[\u3400-\u9fff]/.test(query))qs.set('lang','en');
  if(near){qs.set('lat',near.lat.toFixed(3));qs.set('lon',near.lon.toFixed(3));qs.set('zoom','10');qs.set('location_bias_scale','0.23');}
  const data=await getJSON('https://photon.komoot.io/api/?'+qs,signal,8500,540);
  const results=data.features.map(f=>{
    const p=f.properties;
    const address=[p.housenumber,p.street].filter(Boolean).join(' ');
    let name=p.name||address||p.city||p.locality||p.postcode;
    const [lon,lat]=f.geometry.coordinates;
    const sub=join([address,p.city||p.locality||p.county,p.state,p.postcode,p.country].filter(s=>s!==name));
    const kind=kindNames[p.osm_value]||kindNames[p.osm_key]||kindNames[p.type]||'地点';
    let score=(['bus_stop','bicycle_rental','platform'].includes(p.osm_value)?4:0);
    if(name?.toLowerCase()===query.toLowerCase())score-=2;
    if(p.housenumber && query.startsWith(p.housenumber))score-=3;
    return {name,sub,lat,lon,kind,score,city:p.city};
  }).filter(p=>p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon));
  return results.sort((a,b)=>a.score-b.score);
}
export async function extended(query,signal){
  const zh=/[\u3400-\u9fff]/.test(query);
  const lang=zh?'zh':'en';
  const cities=getJSON('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:query,count:6,language:lang}),signal,6500,800).then(d=>(d.results||[]).map(p=>({name:p.name,sub:join([p.admin2,p.admin1,p.country,'GeoNames']),lat:p.latitude,lon:p.longitude,kind:'地名'})));
  const wiki=getJSON('https://'+lang+'.wikipedia.org/w/api.php?'+new URLSearchParams({origin:'*',action:'query',format:'json',generator:'search',gsrsearch:query,gsrlimit:6,prop:'coordinates',colimit:10,...(zh?{variant:'zh-cn'}:{})}),signal,6500,800).then(d=>Object.values(d.query?.pages||{}).filter(p=>p.coordinates?.length && p.coordinates[0].globe==='earth').sort((a,b)=>a.index-b.index).map(p=>({name:p.title,lat:p.coordinates[0].lat,lon:p.coordinates[0].lon,kind:'地标',sub:'Wikipedia · '+p.coordinates[0].lat.toFixed(4)+', '+p.coordinates[0].lon.toFixed(4)})));
  const found=await Promise.allSettled([wiki,cities]);
  return found.flatMap(r=>r.value||[]);
}

// Census supplies street-number estimates along U.S. road segments. Its JSONP
// runs only on explicit lookup, in an isolated frame without same-origin access.
export function usStreet(address,signal) {
  return new Promise((resolve,reject)=>{
    const url='https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?'+
      new URLSearchParams({address,benchmark:'Public_AR_Current',format:'jsonp',callback:'onLocation'});
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-scripts');
    frame.hidden=true;frame.title=tr('美国地址查询','U.S. address lookup');frame.referrerPolicy='no-referrer';
    const stop=()=>{clearTimeout(timer);frame.remove();window.removeEventListener('message',handle);signal?.removeEventListener('abort',fail);};
    const fail=()=>{stop();reject(Error(tr('Census 不可用','Census unavailable')));};
    const timer=setTimeout(fail,9500);
    const handle=e=>{
      if(e.source!==frame.contentWindow||e.origin!=='null')return;
      if(!Array.isArray(e.data))return fail();
      stop();
      const matches=[];
      for(const m of e.data.slice(0,8)){
        if(typeof m?.matchedAddress!=='string'||!Number.isFinite(m.coordinates?.x)||!Number.isFinite(m.coordinates?.y))continue;
        const [name,...rest]=m.matchedAddress.split(', ');
        matches.push({name,sub:rest.join(', ')+' · U.S. Census',kind:'估算门牌',lon:m.coordinates.x,lat:m.coordinates.y});
      }
      resolve(matches);
    };
    signal?.addEventListener('abort',fail,{once:true});window.addEventListener('message',handle);
    frame.srcdoc='<meta name="referrer" content="no-referrer"><script>function onLocation(d){parent.postMessage(d.result.addressMatches,"*")}<\/script><script src="'+url.replaceAll('&','&amp;')+'" onerror="parent.postMessage(null,\u0027*\u0027)"><\/script>';
    document.body.appendChild(frame);
  });
}

export function lookupPin(p,signal){
  const params=new URLSearchParams({lat:p.lat,lon:p.lon,limit:1,lang:'en'});
  return getJSON('https://photon.komoot.io/reverse?'+params,signal,6000,550).then(d=>{
    const f=d.features?.[0];if(!f)return '';
    const q=f.properties,[lon,lat]=f.geometry.coordinates;
    if(geoDistance({lon,lat},p)>160)return '';
    const street=[q.housenumber,q.street].filter(Boolean).join(' ');
    return join([q.name,street,q.city||q.district,q.state]);
  });
}
