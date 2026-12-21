// A fragment keeps the list out of the site's HTTP requests. It is portable
// between browsers with access to the site, not encrypted or a live sync.
export function pack(trip){
  const raw=JSON.stringify([trip.name.slice(0,120),trip.mode,trip.goal,trip.loop,trip.stops.map(p=>[p.name.slice(0,120),Math.round(p.lat*1e6),Math.round(p.lon*1e6)])]);
  const data=new TextEncoder().encode(raw);
  return '#trip='+btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function unpack(hash){
  if(!hash.startsWith('#trip=') || hash.length>32000)throw Error('无效的地点清单');
  const data=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'));
  const raw=new TextDecoder().decode(Uint8Array.from(data,c=>c.charCodeAt(0)));
  const [name,mode,goal,loop,items]=JSON.parse(raw);
  if(typeof name!=='string'||name.length>120||!['car','foot'].includes(mode)||!['distance','duration','manual'].includes(goal)||typeof loop!=='boolean'||!Array.isArray(items)||items.length<2||items.length>50)throw Error('地点清单不完整');
  const stops=items.map(([name,y,x])=>{
    if(typeof name!=='string'||!name||name.length>120||!Number.isInteger(y)||!Number.isInteger(x)||Math.abs(y)>85051000||Math.abs(x)>180000000)throw Error('地点信息有误');
    const lon=x/1e6,lat=y/1e6;
    return {name,lon,lat,sub:lat.toFixed(5)+', '+lon.toFixed(5)};
  });
  return {name,mode,goal,loop,stops,road:null};
}
