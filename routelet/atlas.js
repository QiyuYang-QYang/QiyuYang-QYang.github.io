import {installMap} from './basemap.js?v=days2';
import {icon,$,$$,esc,mobile} from './icons.js?v=days2';
import {legPaths} from './network.js?v=days2';
import {dayColor} from './days.js';
import {tr} from './i18n.js';

const latlon=p=>[p.lat,p.lon];
export function atlas(events){
  const map=L.map('map',{zoomControl:false,zoomSnap:.1,zoomDelta:1,minZoom:2,maxZoom:19,preferCanvas:false,worldCopyJump:true,attributionControl:true,keyboard:true,boxZoom:false});
  const base=installMap(map,events.fail,events.isExample);
  const lines=L.layerGroup().addTo(map), pins=L.layerGroup().addTo(map), arrows=L.layerGroup().addTo(map);
  const scale=L.control.scale({position:'bottomleft',metric:true,imperial:false,maxWidth:100}).addTo(map);
  let stops=[],paths=[],markers=[],me=null,timer,resizeTimer;
  function mapBounds(){
    const panel=$('#panel').getBoundingClientRect();
    const w=map.getSize().x,h=map.getSize().y;
    const hidden=document.body.classList.contains('picking');
    const x=hidden||mobile()?0:panel.right, bottom=mobile()&&!hidden?Math.max(160,panel.top):h;
    return {x,w,h,bottom};
  }
  let active=0, dayPlan;
  function fit(day=0){
    if(!dayPlan?.days[day-1])day=0;
    active=day;highlight();
    if(!stops.length){if(!map._loaded)map.setView([39.2,-98.1],4);return;}
    const {x,w,h,bottom}=mapBounds(),narrow=mobile();
    const px=narrow?32:Math.min(100,Math.max(40,(w-x)*.115));
    const block=dayPlan?.days[day-1];
    const targets=block?stops.slice(Math.max(0,block.from-1),block.to):stops;
    const bounds=L.latLngBounds(targets.map(latlon));
    paths.forEach((path,i)=>{ if(!day||dayPlan.legs[i]===day)bounds.extend(L.latLngBounds(path)); });
    if(block && dayPlan.legs.length===stops.length && block.to===stops.length)bounds.extend(latlon(stops[0]));
    const top=narrow?78:Math.min(150,h*.185),bot=narrow?36:Math.min(130,h*.155);
    map.stop().fitBounds(bounds,{paddingTopLeft:[x+px,top],paddingBottomRight:[px+(narrow?13:18),h-bottom+bot],maxZoom:stops.length===1?14:17.4,animate:false});
    redraw();
  }
  function center(p,zoom){
    let {x,h,bottom}=mapBounds();
    const z=zoom??Math.max(map.getZoom(),15);
    const focus=map.project(latlon(p),z).subtract([x/2,(bottom-h)/2]);
    map.setView(map.unproject(focus,z),z,{animate:false});
  }
  function drawArrows(){
    arrows.clearLayers();
    if(!paths.length)return;
    const {w,h}=mapBounds();
    const dots=stops.map(p=>map.latLngToContainerPoint(latlon(p)));
    const spacing=mobile()?86:125;
    let next=spacing*.58;
    for(const [idx,path] of paths.entries()){
      if(active && dayPlan.legs[idx]!==active)continue;
      let prev=map.latLngToContainerPoint(path[0]);
      for(let i=1;i<path.length;i++){
        const cur=map.latLngToContainerPoint(path[i]),len=prev.distanceTo(cur);
        if(len===0)continue;
        if(next<=len && Math.max(cur.x,prev.x)>0 && Math.max(cur.y,prev.y)>0 && Math.min(cur.x,prev.x)<w && Math.min(cur.y,prev.y)<h){
          for(let j=next;j<=len;j+=spacing){
            const pt=prev.add(cur.subtract(prev).multiplyBy(j/len));
            if(pt.x<0||pt.y<0||pt.x>w||pt.y>h||dots.some(p=>pt.distanceTo(p)<32))continue;
            const angle=Math.atan2(cur.y-prev.y,cur.x-prev.x);
            const html='<svg width="14" height="14" viewBox="0 0 14 14" style="transform:rotate('+angle+'rad)"><path d="m5.2 4.3 3 2.7-3 2.7" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            L.marker(map.containerPointToLatLng(pt),{icon:L.divIcon({className:'direction',iconSize:[14,14],html}),interactive:false,keyboard:false,zIndexOffset:-10000}).addTo(arrows);
          }
        }
        next-=len;if(next<=0)next+=spacing*(1+Math.floor(-next/spacing));prev=cur;
      }
    }
  }
  function layout(){
    const {x,w,bottom}=mapBounds();
    const actual=markers.map(m=>map.latLngToContainerPoint(m.getLatLng()));
    const coords=[],gap=mobile()?34:40;
    // Keep each true anchor on the road and separate crowded symbols in screen space.
    actual.forEach((p,i)=>{
      let dest=p;
      if(actual.length<=24 && coords.some(q=>p.distanceTo(q)<gap)){
        let best=Infinity;
        for(let r=1;r<=2;r++)for(let a=0;a<16;a++){
          const v=Math.PI*a/8,pt=p.add([Math.cos(v)*gap*r,Math.sin(v)*gap*r]);
          if(coords.some(q=>pt.distanceTo(q)<gap-1)||pt.x<x+16||pt.x>w-16||pt.y<16||pt.y>bottom-16)continue;
          const score=r*10-pt.distanceTo(coords.find(q=>p.distanceTo(q)<gap))/gap+actual.slice(i+1).filter(q=>pt.distanceTo(q)<gap).length*4;
          if(score<best){best=score;dest=pt;}
        }
      }
      coords.push(dest);
      const root=markers[i].getElement();if(!root)return;
      const d=dest.subtract(p),dot=root.querySelector('.dot'),spoke=root.querySelector('.spoke');
      dot.style.translate=d.x+'px '+d.y+'px';
      spoke.hidden=dest===p;
      if(dest!==p){
        spoke.style.width=(dest.distanceTo(p)-8)+'px';
        spoke.style.transform='rotate('+Math.atan2(d.y,d.x)+'rad)';
      }
    });
    const rects=coords.map(p=>[p.x-20,p.y-20,p.x+20,p.y+20]);
    for(let id of ['#map-top','#map-side']){
      const r=$(id).getBoundingClientRect();rects.push([r.left-3,r.top-3,r.right+3,r.bottom+3]);
    }
    const routePts=[];
    for(let shape of paths)for(let i=0;i<shape.length;i+=Math.ceil(shape.length/550)){
      const pt=map.latLngToContainerPoint(shape[i]);routePts.push([pt.x,pt.y]);
    }
    markers.forEach((m,i)=>{
      const p=coords[i],label=m.getElement()?.querySelector('.tag');
      if(!label)return;
      label.style.visibility='hidden';
      if(active && dayPlan.of[i]!==active)return;
      if(p.x<x||p.x>w||p.y<0||p.y>bottom || (markers.length>14 && map.getZoom()<13))return;
      const tw=label.offsetWidth,th=label.offsetHeight;
      const options=[[0,-th/2-25],[0,th/2+24],[tw/2+24,0],[-tw/2-24,0],[tw/2+2,th/2+23],[-tw/2-2,th/2+23],[-tw/2-2,-th/2-23],[tw/2+2,-th/2-23]];
      let best=Infinity,chosen;
      for(const [j,[dx,dy]] of options.entries()){
        const l=p.x+dx-tw/2,r=l+tw,t=p.y+dy-th/2,b=t+th;
        if(l<x+5||r>w-5||t<5||b>bottom-9)continue;
        if(rects.some(box=>!(r+2<box[0]||b+2<box[1]||l-2>box[2]||t-2>box[3])))continue;
        let penalty=j;
        for(const [cx,cy] of routePts)if(cx>l-4&&cx<r+4&&cy>t-4&&cy<b+4)penalty+=10;
        if(penalty<best){best=penalty;chosen={dx,dy,box:[l-4,t-4,r+4,b+4]};}
      }
      if(chosen){
        chosen.dx+=p.x-actual[i].x;chosen.dy+=p.y-actual[i].y;
        label.style.transform='translate(calc(-50% + '+chosen.dx+'px),calc(-50% + '+chosen.dy+'px))';
        label.style.visibility='visible';rects.push(chosen.box);
      }
    });
  }
  function redraw(){
    clearTimeout(timer);
    timer=setTimeout(()=>{layout();drawArrows();},15);
  }
  function highlight(){
    lines.eachLayer(layer=>layer.setStyle({opacity:layer.options.strength*(active && layer.options.day!==active ? .15:1)}));
    markers.forEach((m,i)=>m.setOpacity(active && dayPlan.of[i]!==active ? .3:1));
  }
  function render(trip,focus=true,units='km',plan=null){
    dayPlan=plan;active=0;
    stops=trip.stops;
    pins.clearLayers();lines.clearLayers();arrows.clearLayers();
    markers=[];
    paths=legPaths(trip.road,stops);
    for(const [i,path] of paths.entries()){
      if(path.length<2)continue;
      const day=plan?.legs[i]||1;
      const common={day,lineCap:'round',lineJoin:'round',interactive:false,smoothFactor:.7};
      const strokes=plan?[['#735641',11,.18],['#fffdf9',9.5,1],[dayColor(day),5.8,1]]
        :[['#985339',11,.17],['#fffdf9',9.5,1],['#ee4d24',6.2,1],['#ff6438',4.1,1]];
      for(const [color,weight,strength] of strokes)
        L.polyline(path,{...common,color,weight,opacity:strength,strength}).addTo(lines);
    }

    stops.forEach((p,i)=>{
      const a=i===0,b=i===stops.length-1&&!trip.loop&&!a;

      const symbol=a?'<span class="origin"></span>':b?icon('flag',19):i;
      const d=plan?.of[i]||1;
      const html='<i class="spoke" hidden></i><span '+(plan?'style="background:'+dayColor(d)+'" ':'')+'class="dot '+(a?'start':b?'end':'')+'">'+symbol+'</span><span class="tag">'+esc(p.name)+'</span>';
      const m=L.marker(latlon(p),{icon:L.divIcon({className:'pin',html,iconSize:[36,36],iconAnchor:[18,18]}),alt:p.name,keyboard:true,riseOnHover:true,zIndexOffset:a||b?1000:0,autoPanOnFocus:false}).addTo(pins);
      const accessible=()=>m.getElement()?.setAttribute('aria-label',(plan?tr('第 '+d+' 天','Day '+d)+' · ':'')+p.name);m.on('add',accessible);accessible();
      m.on('click',e=>{L.DomEvent.stopPropagation(e);events.marker(i,m.getElement());});
      markers.push(m);
    });
    scale.options.metric=units==='km';scale.options.imperial=units==='mi';
    if(!scale._mScale || !scale._iScale){scale.remove();scale.addTo(map);}
    if(focus)fit();else redraw();
    if(map._loaded)scale._update();
    if(!map._loaded)map.setView([39,-98],4);
  }
  map.on('moveend zoomend',redraw);
  map.on('click',e=>events.click(e.latlng.wrap()));
  map.on('contextmenu',e=>{L.DomEvent.preventDefault(e);events.pick(e.latlng.wrap());});
  map.on('movestart',()=>events.close());
  document.fonts.ready.then(()=>{if(map._loaded)redraw();});
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{map.invalidateSize();if(!document.body.classList.contains('searching'))fit();},170);
  });
  return {
    map,base,render,fit,center,redraw,
    flash(i,active){markers[i]?.getElement()?.classList.toggle('hot',active);},
    locate(p){
      if(me)me.remove();
      me=L.circleMarker(latlon(p),{radius:8,fillColor:'#3288f2',fillOpacity:1,color:'#fff',weight:3}).addTo(map);
      center(p,15);
    }
  };
}
