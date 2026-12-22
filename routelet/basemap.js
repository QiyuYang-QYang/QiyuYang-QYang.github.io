const P=protomapsL;
const paper='#f2efe7',sea='#b5dbe8';
const classes=s=>{const set=new Set(s.split(' '));return (_,f)=>set.has(f.props.class);};
const pt=(layer,types,fill,minzoom=0,opacity=1)=>({dataLayer:layer,filter:types?classes(types):undefined,minzoom,symbolizer:new P.PolygonSymbolizer({fill,opacity})});
const line=(layer,types,color,width,minzoom=0,opacity=1,dash)=>({dataLayer:layer,filter:types?classes(types):undefined,minzoom,symbolizer:new P.LineSymbolizer({color,width,lineJoin:'round',lineCap:'round',opacity,dash})});
const scaled=(w,lo=.7,hi=26)=>z=>Math.max(lo,Math.min(hi,w*2**((z-14)*.62)));
const paintRules=[
 pt('landuse','residential neighbourhood suburb','#f0ede5',10),
 pt('landuse','industrial commercial retail railway hospital','#ebe8e0',11),
 pt('landuse','university school','#eee7d9',12),
 pt('park',null,'#d8e7cd',5,.65),
 pt('landcover','grass farmland wetland','#d1e4c5',5),
 pt('landcover','wood forest','#bed9b2',5),
 pt('landuse','grass meadow recreation_ground park village_green forest nature_reserve pitch playground cemetery garden golf_course','#c8dfbb',9),
 pt('landcover','sand beach','#f6e7c5',10),
 pt('water',null,sea),
 line('waterway','river',sea,scaled(4,1),7),
 line('waterway','stream canal',sea,scaled(1.6,.7),13),
 pt('building',null,'#e4e0d8',15,.84),
 line('boundary',null,'#b4b3aa',.9,3,.6,[5,5]),
 line('transportation','pier bridge','#e9e6de',scaled(5),11),
 line('transportation','rail transit','#cbc8c0',scaled(1.3),13,.8,[3,3]),
 line('transportation','path track','#fffefa',scaled(1.25),14,.95,[3,2]),
 line('transportation','service driveway','#fffefa',scaled(1.7),14),
 line('transportation','minor residential unclassified living_street','#fffefa',scaled(2.45,1.05),11),
 line('transportation','tertiary','#fffefa',scaled(3.9,1.25),9),
 line('transportation','primary secondary','#dbd6ca',scaled(6.1,1.8),9),
 line('transportation','primary secondary','#fffefa',scaled(4.8,1.35),7),
 line('transportation','motorway trunk','#d9d2c2',scaled(8,2.5),6),
 line('transportation','motorway trunk','#fffdf6',scaled(6.2,1.65),6),
 line('transportation','motorway trunk','#ebe4d2',scaled(1.1),13),
 line('aeroway','runway','#fffdf8',scaled(12),9)
];
const fontFamily='"DM Sans", "PingFang SC", Arial, sans-serif';
const labelProps=['name:en','name_en','name','name:latin'];
function text(dataLayer,types,minzoom,maxzoom,fontSize,fontWeight,fill,pad=8,more={}){
  return {dataLayer,minzoom,maxzoom,filter:types?classes(types):(_,f)=>f.geomType===1,sort:(a,b)=>(a.rank??99)-(b.rank??99),
    symbolizer:new P.Padding(pad,new P.CenteredTextSymbolizer({labelProps,fill,stroke:'#fffcf2ea',width:2,fontFamily,fontSize,fontWeight,maxLineChars:22,letterSpacing:.35,...more}))};
}
function roads(types,minzoom,maxzoom,fontSize,pad){
  return {dataLayer:'transportation_name',filter:classes(types),minzoom,maxzoom,symbolizer:new P.Padding(pad,new P.LineLabelSymbolizer({fontFamily,fontSize,fontWeight:500,fill:'#949185',stroke:'#fffcf6',width:1.8,position:P.LineLabelPlacement.Center,labelProps,repeatDistance:470}))};
}
const labelRules=[
 text('place','country',2,6,15,700,'#6d716b',14,{textTransform:'uppercase',letterSpacing:1.5}),
 text('place','state province',4,9,12,600,'#929186',16,{textTransform:'uppercase',letterSpacing:1.6}),
 text('place','city',5,14,z=>z>=13?20:z>=9?16:13,650,'#77796f',17,{letterSpacing:.25}),
 text('place','town',7,15,z=>z>=11?15:13,600,'#77796f',10),
 text('place','village',9,16,13,550,'#868376',10),
 text('place','suburb quarter neighbourhood borough hamlet island',11,17,11.4,600,'#918f80',13,{textTransform:'uppercase',letterSpacing:1.1}),
 text('water_name',null,5,17,13,500,'#669cae',16,{fontStyle:'italic',stroke:'#cce5ee',width:1.3}),
 text('poi','park garden theme_park national_park',12,19,12,600,'#64875c',10),
 roads('trunk motorway primary secondary',11,20,11.5,9),
 roads('tertiary minor',13,20,11,12),
 text('poi','attraction museum stadium university hospital station railway airport zoo',15,19,12,560,'#767970',7),
 text('poi',null,16,20,11.5,520,'#878275',10),
 roads('path track service',16,20,11,5)
];
const attribution='<a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>';
const native=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>'});
const archived=new P.ZxySource('./maps/{z}-{x}-{y}.pbf',false);
const included=({z,x,y})=>z===13&&x>=1308&&x<=1311&&y>=3164&&y<=3167||z===12&&x>=653&&x<=656&&y>=1582&&y<=1583||z===11&&x>=326&&x<=328&&y>=790&&y<=792;
let online,remote;
async function getOnline(){
  if(!online)online=(async()=>{
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
    try{
      const r=await fetch('https://tiles.openfreemap.org/planet',{signal:ctl.signal});
      const {tiles}=await r.json(),u=tiles[0];
      if(!u.startsWith('https://tiles.openfreemap.org/planet/'))throw Error();
      return new P.ZxySource(u,true);
    }catch(e){online=null;throw e;}finally{clearTimeout(timer);}
  })();
  return online;
}
export function installMap(map,onFail,example){
  let vector=P.leafletLayer({paintRules,labelRules,backgroundColor:paper,attribution,lang:'en',maxDataZoom:14,maxZoom:19,url:'./maps/{z}-{x}-{y}.pbf',keepBuffer:2,updateWhenZooming:false});
  vector.tileSize=256*Math.max(2,window.devicePixelRatio);
  let layer=vector,issues=0;
  const switchMap=(type)=>{
    if(map.hasLayer(layer))map.removeLayer(layer);
    layer=type==='street'?native:vector;
    issues=0;
    layer.addTo(map);
  };
  vector.views.get('').tileCache.source={async get(c,size){
    if(example() && included(c))return archived.get(c,size);
    try{
      remote=await getOnline();
      const data=await Promise.race([remote.get(c,size),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),13500))]);
      if(data.size===0 && c.z<6)throw Error('empty');
      issues=0;return data;
    }catch(e){
      if(e.name==='AbortError')throw e;
      if(included(c))return archived.get(c,size);
      // Missing margin tiles after a day zoom must not hide the bundled SF map.
      if(example() && map._loaded){
        const center=map.project(map.getCenter(),13).divideBy(256).floor();
        if(included({x:center.x,y:center.y,z:13}))return new Map();
      }
      if(++issues>=2 && layer===vector){
        setTimeout(()=>{if(layer===vector){switchMap('street');onFail();}},0);
      }
      return new Map();
    }
  }};
  native.on('tileerror',()=>{if(++issues===5)onFail(true);});
  map.attributionControl.setPrefix(false);layer.addTo(map);
  return {switchMap,type:()=>layer===vector?'paper':'street'};
}
