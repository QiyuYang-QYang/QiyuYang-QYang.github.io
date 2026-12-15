// Orthographic view of a tubular neighbourhood of a trefoil.
// Draw the rings in depth order, leaving a fine engraved contour at each slice.
function mountPlate(host) {
  const canvas = host.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const slider = host.querySelector("input");
  const output = host.querySelector("output");
  const {sin,cos,hypot,PI} = Math;
  const point = t => [sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -sin(3*t)];
  const unit = v => v.map(n => n/hypot(...v));
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  const rings = Array.from({length:620}, (_,i) => {
    const t = i*2*PI/620, center = point(t);
    const tangent = unit(point(t+.001).map((v,j) => v-center[j]));
    const normal = unit(cross(tangent,[0,0,1]));
    return {center,normal,binormal:cross(tangent,normal),radius:.51+.12*cos(3*t+.8)};
  });
  function draw() {
    const size = canvas.clientWidth;
    if (!size) return;
    const px = Math.min(2.5,Math.max(1.5,devicePixelRatio));
    const w = Math.round(size*px);
    if (canvas.width !== w) canvas.width = canvas.height = w;
    ctx.resetTransform();
    ctx.clearRect(0,0,w,w);
    const angle = Number(slider.value)*PI/180;
    output.textContent = String(slider.value).padStart(3,"0")+"°";
    function rotate([x,y,z]) {
      const u=x*cos(angle)-z*sin(angle), v=x*sin(angle)+z*cos(angle);
      const b=y*cos(.42)-v*sin(.42);
      return [u*cos(.32)+b*sin(.32),b*cos(.32)-u*sin(.32),y*sin(.42)+v*cos(.42)];
    }
    const views = rings.map(r => ({p:rotate(r.center),a:rotate(r.normal),b:rotate(r.binormal),r:r.radius}));
    views.sort((a,b)=>a.p[2]-b.p[2]);
    const bounds = [0,1].map(k=>[Math.min(...views.map(v=>v.p[k]-v.r)), Math.max(...views.map(v=>v.p[k]+v.r))]);
    const scale = w*.96/Math.max(...bounds.map(([l,h])=>h-l));
    ctx.translate(...bounds.map(([l,h])=>w/2-scale*(l+h)/2));
    ctx.scale(scale,scale);
    ctx.fillStyle = getComputedStyle(host).getPropertyValue("--paper").trim();
    ctx.strokeStyle = getComputedStyle(host).getPropertyValue("--blue").trim();
    ctx.lineWidth = Math.max(.008,.63*px/scale);
    const circle = new Path2D();
    circle.arc(0,0,1,0,2*PI);
    for (const {p,a,b,r} of views) {
      ctx.save();
      ctx.transform(r*a[0],r*a[1],r*b[0],r*b[1],p[0],p[1]);
      const path = new Path2D();
      path.addPath(circle,ctx.getTransform());
      ctx.resetTransform();
      ctx.lineWidth = Math.max(.009*scale,.68*px);
      ctx.fill(path);
      ctx.stroke(path);
      ctx.restore();
    }
  }
  let start;
  canvas.onpointerdown = e => {
    start = [e.clientX,Number(slider.value)];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    slider.value = (start[1]+360+Math.round((e.clientX-start[0])*270/canvas.clientWidth))%360;
    draw();
  };
  slider.oninput = draw;
  new ResizeObserver(draw).observe(canvas);
  draw();
}
