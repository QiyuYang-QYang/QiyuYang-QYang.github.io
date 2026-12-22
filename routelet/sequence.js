import {split,stay} from './days.js';

function less(a,b) {
  if(!b)return true;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];
  return false;
}

// Multi-day route search. No Euclidean costs. Retain both fixed endpoints,
// including the second occurrence of the origin on a loop.
export function chooseOrder(tsp, costs, {stops,loop,durations,options}) {
  const initial=tsp?.order;
  const n=stops.length, end=loop?0:n-1;
  const given=Array.from({length:n},(_,i)=>i);
  if(loop)given.push(0);
  const middle=given.slice(1,-1);
  let best=null, score=null;
  const seen=new Set();
  function consider(order){
    const key=order.join();
    if(seen.has(key))return;
    seen.add(key);
    let cost=0;
    const times=[];
    for(let i=1;i<order.length;i++){
      const a=order[i-1], b=order[i], price=costs[a][b];
      if(!Number.isFinite(price)||price<0)return;
      cost+=price;
      times.push(durations[a][b]);
    }
    const plan=split(order.slice(0,n).map(i=>stops[i]),times,loop,options);
    if(!plan)return;
    const rank=[plan.overflow,plan.days.length,plan.days.length===1?0:plan.peak,cost];
    if(less(rank,score)){score=rank;best=order;}
  }
  if(initial)consider(initial);
  const locked=stops.some(s=>s.day||s.anchor);
  // A single day with no visit constraints keeps the original optimizer's
  // objective and proof, even when its time budget warrants a suggestion.
  // A multi-day search may pick the same order without proving optimality.
  if(initial && !locked && best && score[1]===1 && (options.count===1 || !score[0]))return tsp;
  consider(given);
  if(middle.length<=7) {
    function visit(i) {
      if(i===middle.length)return consider([0,...middle,end]);
      for(let j=i;j<middle.length;j++){
        [middle[i],middle[j]]=[middle[j],middle[i]];
        visit(i+1);
        [middle[i],middle[j]]=[middle[j],middle[i]];
      }
    }
    visit(0);
    return {order:best,exact:!!best};
  }
  const seed=initial||given;
  // Give constrained searches a feasible starting order even when a TSP
  // tour has several incompatible first/last anchors and fixed-day pins.
  if(locked){
    const first=stops[0].day||stops[0].anchor||stay(stops[0]) ? 0 : null;
    const last=!loop && (stops[end].day||stops[end].anchor||stay(stops[end])) ? end : null;
    const min=Math.max(1,...stops.map(p=>p.day||0),...['first','last'].map(k=>stops.filter(p=>p.anchor===k).length));
    for(let k=options.count||min;k<=(options.count||n);k++){
      const bins=Array.from({length:k},()=>[]);
      const pool=seed.slice(1,-1);
      if(first!==null)bins[0].push(first);
      if(last!==null)bins[k-1].push(last);
      let ok=true;
      for(const i of pool.filter(i=>stops[i].day)){
        const bin=bins[stops[i].day-1]; if(bin)bin.push(i);else ok=false;
      }
      if(!ok)continue;
      for(const i of pool.filter(i=>!stops[i].day&&stops[i].anchor)){
        const a=stops[i].anchor;
        const bin=bins.find(b=>!b.some(j=>stops[j].anchor===a || (a==='first'?j===first:j===last)));
        if(bin)bin.push(i);else ok=false;
      }
      if(!ok)continue;
      for(const i of pool.filter(i=>!stops[i].day&&!stops[i].anchor)){
        const bin=bins.filter(b=>!b.some(j=>j===first&&stops[j].anchor==='last'||j===last&&stops[j].anchor==='first'))
          .sort((a,b)=>a.length-b.length)[0];
        if(bin)bin.push(i);else ok=false;
      }
      if(!ok || bins.some(b=>!b.length))continue;
      const rank=i=>i===first?-2:i===last?2:stops[i].anchor==='first'?-1:stops[i].anchor==='last'?1:0;
      consider([0,...bins.flatMap(b=>b.sort((a,b)=>rank(a)-rank(b))).filter(i=>i!==first&&i!==last),end]);
      if(best && !score[0])break;
    }
  }
  // Bounded best-improvement passes in a worker. Try relocations, swaps and
  // 2-opt reversals. Include incoming cross-day drives in every evaluation.
  const budget=Math.min(6000,Math.floor(1200000/(n*n)));
  for(let pass=0;pass<5 && seen.size<budget;pass++){
    const path=best||seed;
    for(let offset=1;offset<=middle.length-1 && seen.size<budget;offset++){
      for(let i=1;i+offset<path.length-1;i++){
        const j=i+offset;
        const q=path.slice(); [q[i],q[j]]=[q[j],q[i]];consider(q);
        const r=path.slice();r.splice(j,0,r.splice(i,1)[0]);consider(r);
        const s=path.slice();s.splice(i,0,s.splice(j,1)[0]);consider(s);
        if(offset>2)consider([...path.slice(0,i),...path.slice(i,j+1).reverse(),...path.slice(j+1)]);
      }
    }
    if(path===best)break;
  }
  return {order:best,exact:false};
}
