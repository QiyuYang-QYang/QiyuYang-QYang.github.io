import {tr} from './i18n.js';
// Directed costs. Always retain each occurrence of a place, including repeat visits.
export function cost(order, matrix) {
  let sum = 0;
  for (let i=1; i<order.length; ++i) sum += matrix[order[i-1]][order[i]];
  return sum;
}

function heldKarp(c, end, m) {
  const count = 1<<m, dp = new Float64Array(count*m).fill(Infinity);
  const prev = new Int8Array(count*m).fill(-1);
  for(let i=0; i<m; ++i) dp[(1<<i)*m+i] = c[0][i+1];
  for(let mask=1; mask<count; ++mask){
    const base = mask*m;
    for(let left=mask; left; left &= left-1){
      const last = 31-Math.clz32(left & -left), value = dp[base+last];
      if(!Number.isFinite(value)) continue;
      for(let rest=(count-1)^mask; rest; rest &= rest-1){
        const next = 31-Math.clz32(rest & -rest);
        const ix = (mask | (1<<next))*m+next, alt = value+c[last+1][next+1];
        if(alt<dp[ix]) { dp[ix]=alt; prev[ix]=last; }
      }
    }
  }
  let best=Infinity, last=-1, mask=count-1;
  for(let i=0; i<m; ++i){
    const total=dp[mask*m+i]+c[i+1][end];
    if(total<best){ best=total; last=i; }
  }
  if(last===-1) return null;
  const ans=[end];
  while(last!==-1){
    ans.push(last+1);
    const from=prev[mask*m+last]; mask^=1<<last; last=from;
  }
  return ans.concat(0).reverse();
}

function improve(start,c) {
  const n=start.length;
  let path=start, score=cost(path,c);
  // Full directed re-evaluation keeps 2-opt valid even on one-way streets.
  for(let iter=0;iter<n*2;++iter) {
    let candidate=null;
    function consider(t) {
      const v=cost(t,c);
      if(v+1e-6<score){candidate=t; score=v;}
    }
    for(let i=1; i<n-1; ++i) for(let j=i+1; j<n-1; ++j) {
      const a=path.slice(), b=path.slice(), d=path.slice();
      a.splice(j,0,a.splice(i,1)[0]); b.splice(i,0,b.splice(j,1)[0]);
      [d[i],d[j]]=[d[j],d[i]];
      consider(a); consider(b); consider(d);
      if(j-i>=3) consider([...path.slice(0,i),...path.slice(i,j+1).reverse(),...path.slice(j+1)]);
    }
    if(!candidate) break;
    path=candidate;
  }
  return path;
}

export function optimize(matrix,loop=false){
  const n=matrix.length, end=loop?0:n-1, m=n-(loop?1:2);
  if(n<2 || n>50 || !matrix.every(r=>r.length===n)) throw Error(tr('请添加 2 到 50 个地点','Add 2 to 50 places'));
  const c=matrix.map(r=>r.map(v=>Number.isFinite(v) && v>=0?v:Infinity));
  const given=Array.from({length:n},(_,i)=>i);
  if(loop) given.push(0);
  let answer=given;
  if(m>0 && m<=16) {
    answer=heldKarp(c,end,m);
    if(answer && cost(answer,c)>=cost(given,c)-1e-6) answer=given;
  } else if(m>16){
    const choices=[given];
    const mids=given.slice(1,-1);
    for(const first of mids){
      let rem=new Set(mids), route=[0], last=first;
      while(rem.size){
        route.push(last); rem.delete(last);
        let v=Infinity, next=rem.values().next().value;
        for(const i of rem) if(c[last][i]<v){v=c[last][i]; next=i;}
        last=next;
      }
      choices.push([...route,end]);
    }
    const ranked=choices.sort((x,y)=>cost(x,c)-cost(y,c));
    for(const r of ranked.slice(0,5)){
      const improved=improve(r,c);
      if(cost(improved,c)<cost(answer,c)) answer=improved;
    }
  }
  if(!answer || !Number.isFinite(cost(answer,c))) throw Error(tr('无法通过所选道路连接所有地点。请检查起终点、跨海路段或更换出行方式。','Can\'t connect every place by road. Check the start and end, legs across water, or switch travel mode.'));
  return {order:answer,exact:m<=16};
}
if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage=({data})=>{
    try{ self.postMessage(optimize(data.costs,data.loop)); }
    catch(e){ self.postMessage({error:e.message}); }
  };
}
