// A single ink field. Adapted motifs from the five original studies,
// composed for the cover rather than presented as scientific output.
function mountPlate(canvas, toggle) {
  const field = document.createElement("canvas");
  const ctx = field.getContext("2d"), view = canvas.getContext("2d");
  const {sin, cos, exp, PI} = Math;
  let seed = 109;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const noise = () => rand()+rand()+rand()-1.5;

  // Gray–Scott reaction and diffusion: a small periodic ink grain map.
  const n = 72, count = n*n;
  let a = new Float32Array(count).fill(1), b = new Float32Array(count);
  let p = a.slice(), q = b.slice();
  for (let k=0;k<28;k++) {
    const c = Math.floor(rand()*count);
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const m = (c+i*n+j+count)%count;
      a[m]=.5; b[m]=.4;
    }
  }
  for(let step=0;step<350;step++) {
    for(let i=0;i<count;i++) {
      const l=i%n ? i-1 : i+n-1, r=i%n===n-1 ? i-n+1 : i+1;
      const u=(i+n)%count, d=(i-n+count)%count, reaction=a[i]*b[i]*b[i];
      p[i]=a[i]+.16*(a[l]+a[r]+a[u]+a[d]-4*a[i])-reaction+.035*(1-a[i]);
      q[i]=b[i]+.08*(b[l]+b[r]+b[u]+b[d]-4*b[i])+reaction-.097*b[i];
    }
    [a,p]=[p,a]; [b,q]=[q,b];
  }

  // Bounded confidence gathers neighbouring marks into loose bands.
  const bands = Array.from({length:180},()=>rand()*2-1);
  for(let k=0;k<17000;k++) {
    const i=Math.floor(rand()*bands.length), j=Math.floor(rand()*bands.length);
    const delta=(bands[i]-bands[j])*.22;
    if(Math.abs(delta)<.024) {bands[i]-=delta; bands[j]+=delta;}
  }
  const rows = 174, cols = 154;
  // Local alignment of headings and nearest-neighbour phase coupling.
  let heads = Array.from({length:rows},()=>rand()*PI*2);
  let phase = heads.map((_,i)=>i*.074+noise());
  for(let k=0;k<24;k++) {
    heads = heads.map((h,i)=>{
      const l=heads[i-1]??h, r=heads[i+1]??h;
      return Math.atan2(sin(l)+sin(h)+sin(r),cos(l)+cos(h)+cos(r));
    });
    phase = phase.map((v,i)=>v+.2*(sin((phase[i-1]??v)-v)+sin((phase[i+1]??v)-v)));
  }
  const rowsData = phase.map((ph,i)=>{
    const v=i/(rows-1)*2-1;
    const marks=[];
    for(let j=0;j<cols;j++){
      const t=(j+.25*noise())/cols;
      const ink=b[Math.floor(i*n/rows)*n+Math.floor(j*n/cols)];
      const mist=rand()<.16;
      const y=mist ? bands[Math.floor(rand()*bands.length)]+.052*noise() : v;
      const u=t*2-1, bend=sin(PI*t);
      const spread=(mist ? .10 : .002+.012*ink)+.051*(1-bend)**4;
      const x=u*.82+.20*y*cos(4*t+.5)+.12*sin(7*t+2*y)+noise()*spread;
      const z=.29*y+.26*sin(5*t+1.7*y)+.13*sin(9*t-2*y)+.14*y*y;
      const py=z-.32*u+.12*cos(5*t+2.6*y)+noise()*spread;
      const strength= Math.pow(Math.max(0,bend),.28)*(.71+ink);
      marks.push({x,y:py, r:strength*(mist?1.1:1.65), mist, wave:sin(6*t+2*y),
        pulse:cos(4*t-y), dx:cos(heads[i]),dy:sin(heads[i])});
    }
    return {ph,marks};
  });

  let time=0, pointer=0, target=0, size=0, scale=1;
  // A single field passes through differently exposed windows in a 6 × 5 grid.
  function compose() {
    ctx.resetTransform();
    const w = canvas.width, unit=w/6;
    const ink=getComputedStyle(canvas).getPropertyValue("--ink").trim();
    const paper=getComputedStyle(canvas).getPropertyValue("--bg").trim();
    const blue="#253dff", red="#ff5031", green="#bcff42";
    view.resetTransform();
    view.clearRect(0,0,w,canvas.height);
    const block=(x,y,a,b,color)=>{
      view.fillStyle=color;
      view.fillRect(x*unit,y*unit,a*unit,b*unit);
    };
    const sample=(x,y,a,b,color,background,zoom=1)=>{
      if(background) block(x,y,a,b,background);
      ctx.globalCompositeOperation="source-in";
      ctx.fillStyle=color;
      ctx.fillRect(0,0,w,w);
      ctx.globalCompositeOperation="source-over";
      view.drawImage(field,(3+(x-3)/zoom)*unit,(3+(y-2.5)/zoom)*unit,a*unit/zoom,b*unit/zoom,x*unit,y*unit,a*unit,b*unit);
    };
    sample(0,0,6,5,ink);
    sample(2,0,3,3,"#fff",blue);
    sample(4,2,2,2,paper,ink,1.65);
    sample(1,3,2,2,"#101010",green,1.2);
    sample(3,3,1,1,"#101010",red);
    block(5,0,.5,.5,red);
  }
  function draw() {
    const w = canvas.width;
    if(!w) return;
    const blue=getComputedStyle(canvas).getPropertyValue("--blue").trim();
    ctx.resetTransform();
    ctx.clearRect(0,0,w,w);
    ctx.setTransform(w/1.86,0,0,w/1.86,w*.485,w*.48);
    ctx.fillStyle=ctx.strokeStyle=blue;
    ctx.lineWidth=.00165;
    const motion=time*.27+pointer*.85;
    const path=new Path2D();
    for(let i=0;i<rows;i++) {
      const {ph,marks}=rowsData[i];
      const sx=.026*cos(ph*.27+motion), sy=.048*sin(ph*.31+motion);
      const drift=.012*cos(motion+ph);
      for(let j=0;j<cols;j++) {
        const m=marks[j];
        m.px=m.x+sx*m.pulse+drift*m.dx*.3;
        m.py=m.y+sy*m.wave+drift*m.dy*.3;
        const r=m.r*scale;
        ctx.globalAlpha=m.mist ? .45 : .89;
        ctx.fillRect(m.px,m.py,r,r);
        // A local distance threshold leaves a few threads at the folds.
        if(i%3===0 && j && !m.mist) {
          const prev=marks[j-1];
          if((prev.px-m.px)**2+(prev.py-m.py)**2<.00047){
            path.moveTo(prev.px,prev.py);path.lineTo(m.px,m.py);
          }
        }
      }
    }
    ctx.globalAlpha=.64;
    ctx.stroke(path);
    ctx.globalAlpha=1;
    compose();
  }

  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let paused=reduced.matches, visible=false, frameId=0, last=0;
  function frame(now) {
    if(!last || now-last>=50) {
      time+=last ? Math.min(80,now-last)/1000 : 0;
      last=now;
      pointer+=(target-pointer)*.09;
      draw();
    }
    frameId=requestAnimationFrame(frame);
  }
  function sync() {
    cancelAnimationFrame(frameId);
    last=0;
    toggle.textContent="";
    toggle.classList.toggle("still",paused);
    toggle.setAttribute("aria-label",paused ? "Play motion" : "Pause motion");
    if(visible && !paused && !document.hidden) frameId=requestAnimationFrame(frame);
  }
  toggle.hidden=false;
  toggle.onclick=()=>{paused=!paused;sync();};
  canvas.onpointermove=e=>{target=2*e.offsetX/size-1;};
  canvas.onpointerleave=()=>{target=0;};
  reduced.addEventListener("change",()=>{paused=reduced.matches;sync();});
  document.addEventListener("visibilitychange",sync);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",draw);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(canvas);
  new ResizeObserver(()=>{
    size=canvas.clientWidth;
    if(!size) return;
    const unit=Math.ceil(size*Math.min(2.5,Math.max(1.5,devicePixelRatio))/12)*2;
    canvas.width=field.width=field.height=unit*6;
    canvas.height=unit*5;
    scale=Math.max(.0036,1.72/size);
    draw();
  }).observe(canvas);
}
