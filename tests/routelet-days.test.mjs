import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,defaultStay,stay,split,maxDays,schedule,settings,suggestion} from '../routelet/days.js';
import {dayBar} from '../routelet/day-ui.js';
import {solveTrip} from '../routelet/worker.js';
import {pack,unpack} from '../routelet/transfer.js';
import {legPaths,plan,decode} from '../routelet/network.js';
import examples from '../routelet/examples.js';

const visit=stay=>({stay});
const prefs=(count=0,minutes=450)=>({...defaults,count,finish:defaults.start+minutes});
const sum=a=>a.reduce((s,v)=>s+v,0);
const matrix=(n,fn)=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:fn(i,j)));

test('POI defaults, editable overrides and zero-duration transfers',()=>{
  assert.equal(defaultStay({kind:'观景点'}),30);
  assert.equal(defaultStay({kind:'博物馆'}),150);
  assert.equal(defaultStay({kind:'机场'}),0);
  assert.equal(stay({kind:'博物馆',stay:0}),0);
  assert.equal(defaultStay({kind:'other'}),45);
  assert.equal(maxDays({stops:[visit(0),visit(0)],loop:false}),1);
  assert.deepEqual(split([visit(0),visit(0)],[90],false).of,[1,1]);
});

test('automatic length, manual overruns and impossible individual stops',()=>{
  const stops=[60,60,60,60].map(visit),legs=[600,600,600];
  assert.deepEqual(split(stops,legs,false,prefs(0,140)).of,[1,1,2,2]);
  assert.equal(split(stops,legs,false,prefs(1,150)).days[0].over,120);
  assert.equal(split(stops,legs,false,prefs(0,30)).overflow,40*60);
  assert.equal(split(stops,legs,false,prefs(5)),null);
  assert.equal(split(stops,[1,null,1],false),null);
});

test('the arrival day pays for transfers, including every second of a loop',()=>{
  const stops=[visit(0),{stay:45,anchor:'first'},{stay:60,day:2,anchor:'last'}];
  const result=split(stops,[300,600,900],true,prefs(2));
  assert.deepEqual(result.of,[1,1,2]);
  assert.deepEqual(result.legs,[1,2,2]);
  assert.deepEqual(result.days.map(b=>b.drive),[300,1500]);
  assert.deepEqual(result.days.map(b=>b.duration),[3000,5100]);
  assert.deepEqual(result.days.map(b=>b.arrive),[590,625]);
  const open=split([...stops,visit(0)],[300,600,900],false,prefs(2));
  assert.deepEqual(open.legs,result.legs);
  assert.deepEqual(open.of,[1,1,2,2]);
});

test('fixed visit boundaries and infeasible pins are enforced',()=>{
  const stops=[visit(20),{stay:20,anchor:'last'},{stay:20,anchor:'first'},visit(20)];
  assert.deepEqual(split(stops,[50,120,60],false,prefs()).of,[1,1,2,2]);
  assert.equal(split(stops,[50,120,60],false,prefs(1)),null);
  stops[2].day=1;
  assert.equal(split(stops,[50,120,60],false,prefs()),null);
});

// Independent enumeration of all 2^(n-1) partitions. No DP helpers here.
function enumerate(stops,legs,loop,{count,start,finish}){
  const n=stops.length, scores=[];
  for(let mask=0;mask<2**(n-1);mask++){
    const bins=[[]];
    for(let i=0;i<n;i++){
      if(i&&mask&(1<<(i-1)))bins.push([]);
      bins.at(-1).push(i);
    }
    if(count&&bins.length!==count)continue;
    if(bins.some((bin,j)=>bin.some(i=>{
      const p=stops[i];
      return p.day&&p.day!==j+1 || p.anchor==='first'&&i!==bin[0] || p.anchor==='last'&&i!==bin.at(-1);
    })))continue;
    const daily=bins.map(bin=>sum(bin.map(i=>60*stops[i].stay+(i?legs[i-1]:0))));
    if(loop)daily[daily.length-1]+=legs.at(-1);
    const peak=Math.max(...daily);
    scores.push([Math.max(0,peak-(finish-start)*60),daily.length,peak]);
  }
  return scores.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2])[0]||null;
}
test('Split matches exhaustive enumeration on 500 seeded cases',()=>{
  let seed=271828;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
  for(let k=0;k<500;k++){
    const n=rand(7)+2,loop=!!rand(2),options=prefs(rand(2)?0:rand(n)+1,rand(320)+10);
    const stops=Array.from({length:n},()=>({stay:rand(100)+1,day:rand(6)?0:rand(3)+1,anchor:['first','last'][rand(8)]||''}));
    const legs=Array.from({length:n-1+Number(loop)},()=>rand(6000));
    const p=split(stops,legs,loop,options);
    assert.deepEqual(p&&[p.overflow,p.days.length,p.peak],enumerate(stops,legs,loop,options),'case '+k);
    if(p)assert.equal(sum(p.days.map(b=>b.duration)),sum(legs)+sum(stops.map(p=>60*p.stay)));
  }
});

test('optimizing the order can move a pinned first visit past a pinned last visit',()=>{
  const stops=[visit(10),{stay:10,day:2,anchor:'first'},{stay:10,day:1,anchor:'last'},visit(10)];
  const durations=matrix(4,(i,j)=>j===i+1?100:220);
  const params={stops,durations,options:prefs(2),loop:false};
  assert.deepEqual(solveTrip(durations,false,params).order,[0,2,1,3]);
  stops[1].day=1;
  assert.equal(solveTrip(durations,false,params).order,null);
});

test('minimizing the busiest day takes priority over total driving time',()=>{
  const stops=[10,10,10,10].map(visit);
  const durations=[[0,60,600,9000],[9000,0,60,90],[9000,90,0,600],[9000,9000,9000,0]];
  const params={stops,durations,options:prefs(2),loop:false};
  // 0-1-2-3 takes 720s in total and the second day takes 1860s.
  // 0-2-1-3 takes 780s in total with a peak of 1800s.
  assert.deepEqual(solveTrip(durations,false,params).order,[0,2,1,3]);
});

test('larger routes retain all occurrences, both endpoints and hard pins',()=>{
  for(const n of [14,18,50]){
    const loop=n===14, count=5;
    const stops=Array.from({length:n},(_,i)=>({stay:i?30:0,name:'Repeated name'}));
    Object.assign(stops[3],{anchor:'first',day:4});
    Object.assign(stops[7],{anchor:'last',day:2});
    const durations=matrix(n,(i,j)=>50+Math.abs(i-j)*60+(i>j?80:0));
    const options=prefs(count);
    const {order,exact}=solveTrip(durations,loop,{stops,loop,durations,options});
    assert.equal(exact,false);
    assert.equal(order[0],0);
    assert.equal(order.at(-1),loop?0:n-1);
    assert.deepEqual(order.slice(0,n).sort((a,b)=>a-b),stops.map((_,i)=>i));
    const p=split(order.slice(0,n).map(i=>stops[i]),order.slice(1).map((i,k)=>durations[order[k]][i]),loop,options);
    assert.equal(order[p.days[3].from],3);
    assert.equal(order[p.days[1].to-1],7);
  }
});

test('the three bundled OSRM routes retain the entire track and duration',async()=>{
  for(const t of examples){
    const paths=legPaths(t.road,t.stops);
    assert.equal(paths.length,t.road.legs.length);
    assert.equal(sum(paths.map(p=>p.length-1))+1,decode(t.road.shapes[0]).length);
    for(let i=1;i<paths.length;i++)assert.deepEqual(paths[i-1].at(-1),paths[i][0]);
    const trip={...t,goal:'manual',days:prefs(2)};
    const result=await plan(trip,new AbortController().signal,()=>{});
    const p=schedule({...trip,...result});
    assert.equal(p.days.length,2);
    assert.ok(Math.abs(sum(p.days.map(b=>b.drive))-sum(t.road.legs.map(l=>l.duration)))<1e-5);
  }
});

test('share links round-trip day controls and still accept legacy lists',()=>{
  const stops=[{name:'机场',kind:'机场',lat:35,lon:-114,stay:0},{name:'日落',lat:36,lon:-113,stay:28,anchor:'last',day:1}];
  const trip={name:'示例',mode:'car',loop:true,goal:'duration',stops,days:prefs(1,333)};
  const decoded=unpack(pack(trip));
  assert.deepEqual(decoded.days,trip.days);
  assert.equal(decoded.stops[0].stay,0);
  assert.equal(defaultStay(decoded.stops[0]),0);
  assert.equal(decoded.stops[1].anchor,'last');
  assert.equal(decoded.stops[1].day,1);
  assert.equal(decoded.stops[1].stay,28);
  assert.deepEqual(pack(decoded),pack(trip));
  const encode=payload=>'#trip='+Buffer.from(JSON.stringify(payload)).toString('base64url');
  const old=['Trip','foot','manual',false,[['A',0,0],['B',1,1]]];
  assert.equal(unpack(encode(old)).stops.length,2);
  assert.throws(()=>unpack(encode([...old,{count:1,start:600,finish:500}])));
  assert.throws(()=>unpack(pack({...trip,days:prefs(51)})));
  assert.throws(()=>unpack(pack({...trip,stops:[stops[0],{...stops[1],stay:-1}]})));
});

test('one-day planning preserves the original solver and its exact flag',()=>{
  // Include the reported 12-point regression and each side of the 16-intermediate limit.
  for(const [n,loop] of [[10,false],[12,false],[18,false],[17,true],[19,false],[18,true]]){
    const durations=matrix(n,(i,j)=>20+10*Math.abs(i-j));
    const stops=Array.from({length:n},()=>visit(5));
    const reference=solveTrip(durations,loop);
    assert.equal(reference.exact,n-(loop?1:2)<=16);
    for(const options of [prefs(1),prefs(0),prefs(1,30)]){
      const result=solveTrip(durations,loop,{stops,loop,durations,options});
      assert.deepEqual(result,reference);
    }
  }
});

test('a multi-day heuristic retains its approximate label even on the TSP order',()=>{
  const n=12, durations=matrix(n,(i,j)=>Math.abs(i-j)*30);
  const stops=Array.from({length:n},()=>visit(20));
  const tsp=solveTrip(durations,false);
  const result=solveTrip(durations,false,{stops,loop:false,durations,options:prefs(2)});
  assert.deepEqual(result.order,tsp.order);
  assert.equal(tsp.exact,true);
  assert.equal(result.exact,false);
});

test('one day remains the default for new, saved and legacy shared routes',()=>{
  const old=['Trip','foot','manual',false,[['A',0,0],['B',1,1]]];
  const imported=unpack('#trip='+Buffer.from(JSON.stringify(old)).toString('base64url'));
  assert.equal(settings(imported).count,1);
  assert.equal(settings({}).count,1);
  assert.equal(settings(examples[0]).count,1);
  for(const count of [0,1,3]){
    const t={...examples[0],days:prefs(count)};
    assert.equal(settings(unpack(pack(t))).count,count);
  }
});

test('the split suggestion uses current road legs and never changes the stored plan',()=>{
  const trip={stops:[150,150,150,150].map(visit),road:{legs:[100,600,600].map(duration=>({duration}))},loop:false};
  const before=structuredClone(trip), single=schedule(trip);
  assert.equal(single.days.length,1);
  const proposal=suggestion(trip,single);
  assert.equal(proposal.days.length,2);
  assert.equal(proposal.overflow,0);
  assert.deepEqual(trip,before);
  assert.deepEqual(schedule(trip),single);
  const accepted={...trip,days:prefs(proposal.days.length)};
  assert.deepEqual(schedule(accepted),proposal);
  assert.equal(suggestion(accepted,proposal),null);
  const auto={...trip,days:prefs()};
  assert.deepEqual(schedule(auto),proposal);
  const short={...trip,stops:[30,30,30,30].map(visit)};
  assert.equal(suggestion(short,schedule(short)),null);
  const indivisible={loop:false,stops:[visit(0),visit(500)],road:{legs:[{duration:60}]}};
  assert.equal(suggestion(indivisible,schedule(indivisible)),null);
});

test('single-day view stays quiet until a suggestion or a conflict needs attention',()=>{
  const t={stops:[90,90,90,90].map(visit),loop:false,road:{legs:[300,300,300].map(duration=>({duration}))}};
  assert.equal(dayBar(t,schedule(t)),'');
  assert.equal(dayBar({...t,road:null},null),'');
  const optIn={...t,days:prefs(0)};
  assert.equal(dayBar(optIn,schedule(optIn)),'');
  t.stops[1].stay=210;
  const bar=dayBar(t,schedule(t));
  assert.match(bar,/data-act="splitDays" data-i="2"/);
  assert.match(bar,/data-act="dismissDays"/);
  assert.doesNotMatch(bar,/id="daySettings"/);
  assert.match(dayBar(optIn,schedule(optIn)),/id="daySettings"/);
  t.stops[2].day=2;
  assert.equal(schedule(t),null);
  assert.match(dayBar(t,null),/id="daySettings"/);
});
