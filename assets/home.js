const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, "0");
const url = p => (p || "").replace(/^\//, "");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const getJSON = p => fetch(p, { cache: "no-cache" }).then(r => (r.ok ? r.json() : null)).catch(() => null);
const hasCJK = s => /[\u3400-\u9fff]/.test(String(s ?? ""));
const langAttr = s => hasCJK(s) ? ' lang="zh-CN"' : "";

const IW = 2000, IH = 1125, DWELL = 14000, CAP = 0.64, TYPE_SINK = 0.4;
const hero = $("#hero"), back = $("#back"), front = $("#front"), svg = $("#nameSvg"), g = $("#nameG"), t = $("#nameT");
let PHOTOS = [];
const tall = matchMedia("(max-aspect-ratio: 4/5)");
const heroSrc = p => url(tall.matches && p.portrait ? p.portrait : p.image);
const S = { cur: 0, base: 0, cap: 0, rise: 1, riseT: 1, op: 1, opT: 1, mx: 0, my: 0, tmx: 0, tmy: 0, started: performance.now(), busy: false };

Promise.all([getJSON("content/site.json"), getJSON("content/cv.json"), getJSON("content/generated/works.json"), getJSON("content/generated/writing.json"), getJSON("content/generated/library.json"), getJSON("content/generated/things.json")])
  .then(([site, cv, works, writing, library, things]) => {
    site = site || { photos: [] };
    renderSite(site);
    renderWorks(works || []);
    renderWriting(writing || []);
    renderLibrary(library || []);
    renderThings(things || []);
    renderGallery((site.photos || []).filter(p => p.in_gallery !== false));
    renderCV(cv || { sections: [] });
    if (site.hero === "photos") startHero((site.photos || []).filter(p => p.on_homepage !== false && p.image));
    else {
      hero.classList.add("print");
      mountPlate($(".plate canvas"), $("#motion"));
    }
  });

function renderSite(site) {
  const name = site.name || "Qiyu Yang";
  t.textContent = site.short_name || name.split(" ")[0];
  $("#mark").textContent = name;
  $("#h1").textContent = name;
  $("#copyright").textContent = `© ${new Date().getFullYear()} ${name}`;
  $("#mail").textContent = site.email || "";
  ["#ghTop", "#ghFoot"].forEach(id => { $(id).href = site.github || "#"; $(id).hidden = !site.github; });
  $("#copy").hidden = !site.email;
}

// Abstract illustrations only. The work itself comes from the CMS.
function projectPrint(title) {
  const repeat = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join("");
  let ink;
  if (/clinical|ICH\b/i.test(title)) {
    // Synthetic contours share a center but disagree along the margins.
    const contour = (k, i) => {
      const {sin, cos, PI} = Math;
      const u = i / 23, phase = k * 2 * PI / 3;
      const d = repeat(128, j => {
        const t = j * PI / 64;
        const r = .27 + .73*u + .065*cos(3*t+.5) + .03*sin(5*t-2*u)
          + u*(.25*cos(t-phase) + .12*sin(2*t+phase+u));
        const x = 223 + 150*r*cos(t) + 33*r*sin(t);
        const y = 135 + 84*r*sin(t) - 23*r*cos(t);
        return (j ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      });
      return '<path d="' + d + 'Z"/>';
    };
    ink = '<rect width="480" height="280" fill="#101113"/>' +
      '<g fill="none" stroke="#eff3ff" stroke-width="1.2" stroke-opacity=".75">' +
      repeat(3, k => repeat(24, i => contour(k, i))) + '</g>';
  } else if (/vibration|crab/i.test(title)) {
    ink = '<rect width="480" height="280" fill="#ff5031"/>' +
      repeat(2,k=>repeat(39,i=>`<circle cx="${164+152*k}" cy="140" r="${4+i*6}" fill="none" stroke="#191616" stroke-width="2.2"/>`));
  } else {
    ink = '<rect width="480" height="280" fill="#223ef5"/>' +
      repeat(14,i=>repeat(7,j=>`<rect x="${39+29*i}" y="${40+j*31}" width="${(i*7+j*11)%5<2?11:24}" height="${10+6*Math.sin(i*.5+j*.7)}" fill="${(i+j*3)%7===0?'#adff45':'white'}"/>`));
  }
  return `<svg class="project-print" viewBox="0 0 480 280" aria-hidden="true">${ink}</svg>`;
}

function renderWorks(list) {
  const box = $("#workRows"), dialog = $("#project");
  $("#workN").textContent = `(${pad(list.length)})`;
  box.innerHTML = list.length ? list.map(w => `
    <button type="button" aria-haspopup="dialog">
      ${projectPrint(w.title)}
      <span class="yr">${esc(w.year)}</span>
      <span class="tt"${langAttr(w.title)}>${esc(w.title)}</span>
      <span class="tg"${langAttr(w.tags)}>${esc(w.tags)}</span>
      <span class="pl" aria-hidden="true"></span>
    </button>`).join("") : '<p class="empty">Nothing here yet.</p>';
  box.querySelectorAll("button").forEach((btn,i) => {
    const w=list[i];
    btn.onclick=()=>{
      $("#projectTitle").textContent=w.title;
      dialog.querySelector(".project-meta").textContent=[w.year,w.where,w.tags].filter(Boolean).join("  ·  ");
      dialog.querySelector(".prose").innerHTML=w.html || "";
      dialog.lang=hasCJK(w.title+w.html)?"zh-CN":"en";
      dialog.showModal();
      dialog.scrollTop=0;
    };
  });
  dialog.onclick=e=>{
    if(e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  };
}

function thingPrint(title) {
  if (/routelet/i.test(title)) {
    const stops = [[62,206],[118,92],[196,148],[262,64],[318,182],[384,118],[428,214]];
    const streets = Array.from({length:9}, (_,i) => `<path d="M${-20+i*62} 300 L${60+i*62} -20"/><path d="M-20 ${30+i*34} L500 ${-10+i*34}"/>`).join("");
    const P = i => stops[Math.max(0, Math.min(stops.length - 1, i))];
    const route = `M${stops[0].join(" ")}` + stops.slice(1).map((b, k) => {
      const i = k + 1, a = P(i - 1), c1 = [a[0] + (b[0] - P(i - 2)[0]) / 6, a[1] + (b[1] - P(i - 2)[1]) / 6], c2 = [b[0] - (P(i + 1)[0] - a[0]) / 6, b[1] - (P(i + 1)[1] - a[1]) / 6];
      return ` C${c1.join(" ")} ${c2.join(" ")} ${b.join(" ")}`;
    }).join("");
    const dots = stops.slice(1,-1).map(([x,y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#f6592e" stroke="#f5f2eb" stroke-width="3"/>`).join("");
    const [s, e] = [stops[0], stops.at(-1)];
    return `<svg class="project-print" viewBox="0 0 480 280" aria-hidden="true"><rect width="480" height="280" fill="#f5f2eb"/><g stroke="#e2ddd0" stroke-width="1.4" fill="none">${streets}</g><path d="${route}" fill="none" stroke="#f6592e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${dots}<circle cx="${s[0]}" cy="${s[1]}" r="11" fill="#f5f2eb" stroke="#f6592e" stroke-width="6"/><rect x="${e[0]-10}" y="${e[1]-10}" width="20" height="20" rx="4" fill="#1e2223"/></svg>`;
  }
  return projectPrint(title);
}

function renderThings(list) {
  $("#things").hidden = $("#navThings").hidden = !list.length;
  if (!list.length) return;
  const dialog = $("#project");
  $("#thingN").textContent = `(${pad(list.length)})`;
  $("#thingRows").innerHTML = list.map(w => `
    <button type="button" aria-haspopup="dialog">
      ${w.image ? `<img class="project-print" src="${esc(url(w.image))}" alt="" loading="lazy">` : thingPrint(w.title)}
      <span class="yr">${esc(w.year)}</span>
      <span class="tt"${langAttr(w.title)}>${esc(w.title)}</span>
      <span class="tg"${langAttr(w.tags)}>${esc(w.tags)}</span>
      <span class="pl" aria-hidden="true"></span>
    </button>`).join("");
  $("#thingRows").querySelectorAll("button").forEach((btn, i) => {
    const w = list[i];
    btn.onclick = () => {
      $("#projectTitle").textContent = w.title;
      dialog.querySelector(".project-meta").textContent = [w.year, w.tags].filter(Boolean).join("  ·  ");
      const open = w.url ? `<p><a class="btn" href="${esc(w.url)}" target="_blank" rel="noopener">Open ${esc(w.title)} ↗︎</a></p>` : "";
      dialog.querySelector(".prose").innerHTML = (w.html || "") + open;
      dialog.lang = hasCJK(w.title + w.html) ? "zh-CN" : "en";
      dialog.showModal();
      dialog.scrollTop = 0;
    };
  });
}

function prefLang() {
  try { const v = localStorage.getItem("lang"); if (v === "zh" || v === "en") return v; } catch {}
  return /^zh/i.test(navigator.language || "") ? "zh" : "en";
}

function pickVersions(list, lang) {
  const seen = new Set(), out = [];
  for (const w of list) {
    const key = w.pair || w.slug;
    if (seen.has(key)) continue;
    seen.add(key);
    const alt = w.alt && list.find(o => o.slug === w.alt);
    out.push(alt && w.lang !== lang && alt.lang === lang ? alt : w);
  }
  return out;
}

function renderWriting(all) {
  const list = pickVersions(all, prefLang());
  $("#writeN").textContent = `(${pad(list.length)})`;
  $("#writeRows").innerHTML = list.length ? list.map(w => `
    <div class="row"><a href="post.html#${encodeURIComponent(w.slug)}"><span class="yr">${esc(w.date || w.kind || "")}${w.alt ? `<span class="langs">EN · 中文</span>` : ""}</span><span class="tt"${langAttr(w.title)}>${esc(w.title)}</span><span class="tg"${langAttr(w.summary)}>${esc(w.summary || "")}</span><span class="pl" aria-hidden="true">→</span></a></div>`).join("")
    : `<p class="empty">First essays coming soon.</p>`;
}

function renderLibrary(list) {
  $("#library").hidden = $("#navLibrary").hidden = !list.length;
  if (!list.length) return;
  $("#libN").textContent = `(${pad(list.length)})`;
  $("#libRows").innerHTML = list.map(w => {
    const media = w.youtube
      ? `<button type="button" class="yt" data-id="${esc(w.youtube)}" aria-label="Play ${esc(w.title)}"><img src="https://i.ytimg.com/vi/${esc(w.youtube)}/hqdefault.jpg" alt="" loading="lazy"><span class="play" aria-hidden="true"></span></button>`
      : "";
    return `<details><summary><span class="yr">${esc(w.kind || "Link")}</span><span class="tt"${langAttr(w.title)}>${esc(w.title)}</span><span class="tg"${langAttr(w.by || w.host)}>${esc(w.by || w.host)}</span><span class="pl" aria-hidden="true">+</span></summary>
    <div class="body">${media}<div class="prose"${langAttr(w.html)}>${w.html || ""}</div><span class="label lib-meta"><a href="${esc(w.url)}" target="_blank" rel="noopener">Open ${esc(w.host)} ↗︎</a>${w.added ? `<span>Added ${esc(w.added)}</span>` : ""}</span></div></details>`;
  }).join("");
}

document.addEventListener("click", e => {
  const b = e.target.closest(".yt");
  if (!b) return;
  const f = document.createElement("iframe");
  f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.id)}?autoplay=1&rel=0`;
  f.title = b.getAttribute("aria-label");
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  f.className = "yt-frame";
  b.replaceWith(f);
});

function renderGallery(list) {
  $("#photoN").textContent = `(${pad(list.length)})`;
  $("#gallery").innerHTML = list.map(p => `<figure><img src="${esc(url(p.image))}" alt="${esc(p.place)}" loading="lazy"><figcaption><span>${esc(p.place)}</span><span>${esc(p.date)}</span></figcaption></figure>`).join("");
}

function renderCV(cv) {
  const box = $("#cvGrid"), btn = $("#cvPdf");
  if (!cv.pdf) { box.innerHTML = ""; return; }
  const href = url(cv.pdf);
  btn.href = href; btn.setAttribute("download", ""); btn.textContent = "Download ↓︎"; btn.hidden = false;
  box.className = "cv-pages";
  box.innerHTML = `<p class="label">Loading CV…</p>`;
  const io = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting)) { io.disconnect(); drawPdf(href, box); }
  }, { rootMargin: "1200px 0px" });
  io.observe(box);
}

async function drawPdf(href, box) {
  try {
    const pdfjs = await import(new URL("assets/pdfjs/pdf.min.mjs", location.href).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("assets/pdfjs/pdf.worker.min.mjs", location.href).href;
    const doc = await pdfjs.getDocument(new URL(href, location.href).href).promise;
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    const links = await Promise.all(pages.map(p => p.getAnnotations().catch(() => [])));
    let lastW = 0;
    const draw = async () => {
      const w = box.clientWidth;
      if (!w || w === lastW) return;
      lastW = w;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const frag = document.createDocumentFragment();
      for (const [i, page] of pages.entries()) {
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: w / base.width });
        const sheet = document.createElement("div");
        sheet.className = "cv-page";
        sheet.style.aspectRatio = `${vp.width} / ${vp.height}`;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(vp.width * dpr); canvas.height = Math.round(vp.height * dpr);
        canvas.setAttribute("aria-label", `CV page ${i + 1} of ${pages.length}`);
        sheet.appendChild(canvas);
        for (const a of links[i]) {
          if (a.subtype !== "Link" || !a.url) continue;
          const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect);
          const el = document.createElement("a");
          el.href = a.url; el.target = "_blank"; el.rel = "noopener";
          el.style.cssText = `left:${Math.min(x1, x2) / vp.width * 100}%;top:${Math.min(y1, y2) / vp.height * 100}%;width:${Math.abs(x2 - x1) / vp.width * 100}%;height:${Math.abs(y2 - y1) / vp.height * 100}%`;
          el.setAttribute("aria-label", a.url);
          sheet.appendChild(el);
        }
        frag.appendChild(sheet);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
      }
      box.replaceChildren(frag);
    };
    await draw();
    let t;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(draw, 200); }).observe(box);
  } catch (e) {
    box.innerHTML = `<p>The CV could not be displayed here. <a href="${esc(href)}">Open the PDF</a>.</p>`;
  }
}

$("#copy").addEventListener("click", async () => {
  const b = $("#copy");
  try { await navigator.clipboard.writeText($("#mail").textContent); b.textContent = "Copied"; }
  catch { const r = document.createRange(); r.selectNodeContents($("#mail")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected"; }
  setTimeout(() => (b.textContent = "Copy"), 1600);
});

const pct = (v, d) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v != null ? (n > 1 ? n / 100 : n) : d; };

function startHero(list) {
  PHOTOS = list.map(p => ({ ...p, over: !p.front, ink: p.ink === "dark" ? "#1e2b3a" : "#ffffff", ridge: pct(p.ridge, 0.6), sink: pct(p.sink, 0) }));
  if (!PHOTOS.length) return;
  PHOTOS.forEach((p, i) => {
    p.b = Object.assign(new Image(), { src: heroSrc(p), alt: "" });
    if (p.fit === "contain") p.b.classList.add("contain");
    back.appendChild(p.b);
    if (p.front) { p.f = Object.assign(new Image(), { src: url(p.front), alt: "" }); front.appendChild(p.f); }
    const th = document.createElement("button");
    th.type = "button"; th.className = "thumb";
    th.style.backgroundImage = `url("${url(p.image)}")`;
    th.setAttribute("aria-label", "Show " + p.place);
    th.addEventListener("click", () => go(i));
    $("#thumbs").appendChild(th); p.th = th;
  });
  $("#thumbs").hidden = PHOTOS.length < 2;
  apply(0);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    layout();
    setTimeout(() => { S.riseT = 0; S.started = performance.now(); }, 350);
  });
  addEventListener("resize", layout);
  tall.addEventListener("change", () => PHOTOS.forEach(p => { if (p.portrait) p.b.src = heroSrc(p); }));
  requestAnimationFrame(tick);
}

function layout() {
  if (!PHOTOS.length) return;
  const W = hero.clientWidth, H = hero.clientHeight, p = PHOTOS[S.cur];
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const sc = Math.max(W / IW, H / IH) * 1.06;
  const dh = IH * sc, oy = (H - dh) / 2;
  let fs = (0.34 * H) / CAP;
  t.setAttribute("font-size", fs);
  t.setAttribute("x", W / 2);
  const len = t.getComputedTextLength();
  const maxW = W > 720 ? W - 240 : W * 0.9;
  if (len > maxW) { fs *= maxW / len; t.setAttribute("font-size", fs); }
  S.cap = fs * CAP;
  S.base = p.over ? H * p.ridge : oy + p.ridge * dh + S.cap * p.sink * TYPE_SINK;
  t.setAttribute("y", S.base);
}

function apply(i) {
  const p = PHOTOS[i];
  PHOTOS.forEach((q, j) => { q.b.classList.toggle("on", j === i); q.f && q.f.classList.toggle("on", j === i); q.th.classList.toggle("on", j === i); });
  hero.style.setProperty("--hero-ink", p.ink);
  hero.classList.toggle("over", p.over);
  hero.classList.toggle("plain", !!p.plain);
  const cap = [p.place, p.date].filter(Boolean).join(" · ");
  $("#caption").innerHTML = p.link ? `<a href="${esc(p.link)}">${esc(cap)}</a>` : esc(cap);
  S.cur = i; layout();
}

const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
async function go(i) {
  if (S.busy || i === S.cur) return;
  S.busy = true;
  S.riseT = 1; S.opT = PHOTOS[S.cur].over ? 0 : 1;
  await wait(650);
  S.opT = 0; await wait(150);
  apply(i);
  S.rise = 1; S.op = 0;
  await wait(500);
  S.riseT = 0; S.opT = 1;
  S.started = performance.now();
  S.busy = false;
}

hero.addEventListener("pointermove", e => {
  const r = hero.getBoundingClientRect();
  S.tmx = (e.clientX - r.left) / r.width - 0.5;
  S.tmy = (e.clientY - r.top) / r.height - 0.5;
}, { passive: true });
hero.addEventListener("pointerleave", () => { S.tmx = 0; S.tmy = 0; });

function tick(now) {
  const H = hero.clientHeight;
  const sp = Math.min(1, Math.max(0, scrollY / H));
  S.rise += (S.riseT - S.rise) * (reduce ? 1 : 0.06);
  S.op += (S.opT - S.op) * (reduce ? 1 : 0.09);
  S.mx += (S.tmx - S.mx) * 0.07; S.my += (S.tmy - S.my) * 0.07;
  const m = reduce ? 0 : 1;
  const ty = S.rise * S.cap * 1.08 + sp * S.cap * 0.9 + S.my * 10 * m;
  g.style.transform = `translate(${(S.mx * 18 * m).toFixed(2)}px, ${ty.toFixed(2)}px)`;
  g.style.opacity = S.op.toFixed(3);
  const lt = `translate3d(${(-S.mx * 10 * m).toFixed(2)}px, ${(-S.my * 8 * m + sp * H * 0.12).toFixed(2)}px, 0) scale(${(1 + sp * 0.06).toFixed(4)})`;
  back.style.transform = lt; front.style.transform = lt;

  const frac = Math.min(1, (now - S.started) / DWELL);
  $("#timer").style.height = (frac * 100).toFixed(1) + "%";
  if (frac >= 1 && !S.busy && PHOTOS.length > 1) {
    if (document.hidden || sp > 0.6) S.started = now;
    else go((S.cur + 1) % PHOTOS.length);
  }
  requestAnimationFrame(tick);
}

