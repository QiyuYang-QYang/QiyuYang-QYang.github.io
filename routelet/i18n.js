const KEY='wayfold-lang';
function initial(){
  if(typeof WorkerGlobalScope!=='undefined'&&/^lang:(zh|en)$/.test(self.name))return self.name.slice(5);
  try{const saved=localStorage.getItem(KEY);if(saved==='zh'||saved==='en')return saved;}catch{}
  return /^zh/i.test(globalThis.navigator?.language||'')?'zh':'en';
}
export const lang=initial();
export const tr=(zh,en)=>lang==='en'?en:zh;
export function setLang(next){
  try{localStorage.setItem(KEY,next);}catch{}
  location.reload();
}
const kinds={酒店:'Hotel',汽车旅馆:'Motel',民宿:'Guesthouse',青旅:'Hostel',餐厅:'Restaurant',咖啡店:'Café',酒吧:'Bar',博物馆:'Museum',画廊:'Gallery',公园:'Park',机场:'Airport',车站:'Station',停车场:'Parking',公交站:'Bus stop',单车站:'Bike rental',观景点:'Viewpoint',景点:'Attraction',城市:'City',城镇:'Town',村庄:'Village',地址:'Address',街道:'Street',医院:'Hospital',超市:'Supermarket',大学:'University',商场:'Mall',快餐:'Fast food',商店:'Shop',山峰:'Peak',入口:'Entrance',站台:'Platform',地区:'District',地名:'Place',纪念地:'Memorial',纪念碑:'Monument',地点:'Place',坐标:'Coordinates',选点:'Map pin',地标:'Landmark',估算门牌:'Estimated address'};
export const kindName=k=>lang==='en'?(kinds[k]||k):k;
const samples={旧金山一日游:'San Francisco Day Trip',费城老城漫步:'Philadelphia Old City Walk',亚利桑那环线:'Arizona Loop'};
export const sampleName=name=>lang==='en'?(samples[name]||name):name;
export function applyStatic(){
  document.documentElement.lang=lang==='en'?'en':'zh-CN';
  document.body.classList.toggle('lang-en',lang==='en');
  if(lang!=='en')return;
  document.title='Routelet · Multi-stop route planner';
  document.querySelector('meta[name="description"]')?.setAttribute('content','Search places, fix a start and end, and plan a multi-stop driving or walking route automatically.');
  for(const el of document.querySelectorAll('[data-en]'))el.textContent=el.dataset.en;
  for(const el of document.querySelectorAll('[data-en-title]'))el.title=el.dataset.enTitle;
  for(const el of document.querySelectorAll('[data-en-aria]'))el.setAttribute('aria-label',el.dataset.enAria);
}
