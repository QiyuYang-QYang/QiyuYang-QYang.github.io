const paths={
calendar:"M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2M8 17h2",
plus:'M12 5v14M5 12h14',minus:'M5 12h14',x:'m6 6 12 12M6 18 18 6',
car:'M4 10 5.6 5.6A2.2 2.2 0 0 1 7.7 4h8.6a2.2 2.2 0 0 1 2.1 1.6L20 10M4 10h16q2 0 2 2v5q0 1-1 1H3q-1 0-1-1v-5q0-2 2-2ZM4 18v2.2h2.5V18M17.5 18v2.2H20V18M5.5 14h2M16.5 14h2M2 8l2 1M22 8l-2 1',
walk:'M15.3 3.6a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM6.5 12.2l1-3.6 4.3-1.9q1.2-.4 1.9.8l2.1 3.7 3.4 1.1M12 7.1l-1.7 6.3 4.1 3 1.5 5.2M10.5 13 9 18l-4.4 3',
layers:'m2 8 10-5.5L22 8l-10 5.5zM2 12l10 5.5L22 12M2 16l10 5.5L22 16',
pin:'M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 0 1 15 0ZM14.6 10a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0Z',
pinplus:'M14.6 3A7.5 7.5 0 0 0 4 10c0 5 7.5 12 7.5 12s6.2-5.8 7.3-10.5M14 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 2v6m-3-3h6',
fit:'M9 4H5a1 1 0 0 0-1 1v4m11-5h4a1 1 0 0 1 1 1v4M4 15v4a1 1 0 0 0 1 1h4m6 0h4a1 1 0 0 0 1-1v-4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v2m0 16v2M2 12h2m16 0h2M14.3 12a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 1 1 4.6 0Z',
folder:'M3 18V6a2 2 0 0 1 2-2h4l2.8 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
dots:'M5 12h.01M12 12h.01M19 12h.01',
grip:'M9 5.5h.01M9 12h.01M9 18.5h.01M15 5.5h.01M15 12h.01M15 18.5h.01',
edit:'M14.8 5.2 18.6 9M4 20l4.5-1 12-12a1.5 1.5 0 0 0 0-2.2l-1.3-1.3a1.5 1.5 0 0 0-2.2 0l-12 12Z',
down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',right:'m9 6 6 6-6 6',check:'M4 12.5 9.2 18 20 6',
share:'M12 15V2.5m-4 4 4-4 4 4M7.5 9H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1.5',
route:'M7 6a2.25 2.25 0 1 1-4.5 0A2.25 2.25 0 1 1 7 6ZM21.5 18a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 1 1 4.5 0ZM7 6h10a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h10',
sliders:'M4 7h5m4 0h7M4 17h9m4 0h3M12.5 7A2.5 2.5 0 1 1 7.5 7a2.5 2.5 0 1 1 5 0ZM17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
start:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM14.3 12a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 1 1 4.6 0Z',
flag:'M5 21V4q3-2 7-.5t7-.5v10q-3 2-7 .5T5 14',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2.2',
trash:'M3.5 6h17M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
swap:'M4 8h16l-4-4M20 16H4l4 4',
copy:'M9 8h10a2 2 0 0 1 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2ZM4 16H3V5q0-2 2-2h10v1',
info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2',
search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
navigation:'M3 11 21 3l-8 18-2.2-8z',
download:'M12 3v12m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
map:'m2.5 5 6-2.5 7 3 6-2.5v16l-6 2.5-7-3L2.5 21ZM8.5 2.5v16m7-13v16',
loop:'M4 11a8 8 0 1 1 2 6M4 5v6h6',
ruler:'m3 16 13-13 5 5-13 13zM13 6l2 2m-6 2 2 2m-6 2 2 2',
undo:'M3.5 10h11.8a5.2 5.2 0 0 1 0 10.4H11M8.5 5l-5 5 5 5',
};
export function icon(name,size=20){
  return '<svg class="i i-'+name+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='dots'?3.5:name==='grip'?3:1.85)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
}
export function esc(v=''){return String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");}
export const $=(s,root=document)=>root.querySelector(s);
export const $$=(s,root=document)=>[...root.querySelectorAll(s)];
export const mobile=()=>matchMedia('(max-width: 760px)').matches;
export const span=(label,sub)=>'<span class="words"><strong>'+esc(label)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>';
export const btn=(act,ic,label,sub='',extra='')=>'<button class="menurow" data-act="'+act+'" '+extra+'>'+icon(ic,19)+span(label,sub)+'</button>';

