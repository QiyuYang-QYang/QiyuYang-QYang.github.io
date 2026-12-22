import {optimize} from './optimize.js?v=days2';
import {chooseOrder} from './sequence.js';
export function solveTrip(costs,loop,params){
  let tsp;
  try {tsp=optimize(costs,loop);}catch(e){if(!params)throw e;}
  if(!params)return tsp;
  return chooseOrder(tsp,costs,params);
}
if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage=({data})=>{
    try{ self.postMessage(solveTrip(data.costs,data.loop,data.params)); }
    catch(e){ self.postMessage({error:e.message}); }
  };
}
