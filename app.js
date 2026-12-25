'use strict';
let geometry,report,board,idx=0,drag=null,map;
const example={
  "planes": [
    [
      [
        0,
        0
      ],
      [
        34,
        0
      ],
      [
        34,
        26
      ],
      [
        0,
        26
      ]
    ]
  ],
  "holes": [
    [
      [
        16,
        3
      ],
      [
        18,
        3
      ],
      [
        18,
        27
      ],
      [
        16,
        27
      ]
    ]
  ],
  "signal": [
    [
      7,
      13
    ],
    [
      27,
      13
    ]
  ]
};
const plain=pts=>pts.map(pair=>pair.join(',')).join(' ');
const mm=v=>v===null?'—':Number(v.toFixed(4))+' mm';
function render(data,label='手工几何',selected=0) {
  const answer=ReturnPath.analyse(data,Number(by('grid').value));
  // Keep original user data isolated from any extra fields in an uploaded report.
  geometry={planes:data.planes,signal:data.signal,holes:data.holes};
  report=answer;idx=selected;
  by('data').value=JSON.stringify(geometry,null,2);
  by('caption').textContent=label;
  by('trace').textContent=mm(report.trace);
  by('missing').textContent=mm(report.missing);
  const fine=report.results[1];
  by('distance').textContent=mm(fine.length);
  by('result').className='notice'+(!report.unstable&&fine.length!==null&&report.missing===0?' ok':'');
  by('result').textContent=report.unstable?'两档网格的连通性不同或长度相差超过 5%，请复核原始铜区。':
    fine.length===null?fine.reason+'。两档结果都无法单独证明物理断路。':
    report.missing?'投影跨过缺口，白色虚线给出同层几何候选。只比较首尾投影，不代表真实电流分布。':
    '投影未检测到正长度的缺铜区间。边缘相切、跨层和实际回流仍需单独复核。';
  by('review').innerHTML=report.results.map((r,i)=>'<p>'+(i?'细':'粗')+'网格 · 间距 '+mm(r.step)+'　'+(r.reason||'路径 '+mm(r.length))+'</p>').join('');
  by('intervals').textContent=report.gaps.map(([a,b])=>a.map(fmt).join(', ')+' → '+b.map(fmt).join(', ')).join('　/　')||'未发现缺口';
  by('point').innerHTML=options(geometry.signal.map((p,i)=>[i,(i+1)+' · '+p.map(fmt).join(', ')]),idx);
  coordinates();draw();
}
function coordinates(){
  const [x,y]=geometry.signal[idx];
  by('coords').innerHTML=field('x','X · mm',x)+field('y','Y · mm',y);
  by('remove').disabled=geometry.signal.length<=2;
}
function draw(){
  const {planes,holes,signal}=geometry;
  const points=planes.flat().concat(signal);
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const k=Math.min(680/(x1-x0),360/(y1-y0)),cx=(x0+x1)/2,cy=(y0+y1)/2;
  map=([x,y])=>[375+(x-cx)*k,210+(y-cy)*k];
  map.back=([x,y])=>[cx+(x-375)/k,cy+(y-210)/k].map(n=>+n.toFixed(4));
  const poly=(p,attr)=>'<polygon points="'+plain(p.map(map))+'" '+attr+'/>';
  const line=(p,c,w,dash='')=>'<polyline points="'+plain(p.map(map))+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>';
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 420"><rect width="750" height="420" fill="#122931"/>';
  svg+='<defs><pattern id="gridlines" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#7cbdb1" stroke-opacity=".22"/></pattern></defs>';
  for(const p of planes)svg+=poly(p,'fill="#14524d" stroke="#6bcdb6" fill-rule="evenodd"')+poly(p,'fill="url(#gridlines)" fill-rule="evenodd"');
  for(const p of holes)svg+=poly(p,'fill="#122931" stroke="#7db6bb" fill-rule="evenodd"');
  if(by('show').checked){
    if(by('coarse').checked)svg+=line(report.results[0].path,'#86d9ff',7);
    svg+=line(report.results[1].path,'#f5fff6',3,'7 7');
  }
  svg+=line(signal,'#f7ce71',5);
  for(const gap of report.gaps)svg+=line(gap,'#ff6745',8);
  for(const [i,p] of signal.entries()){
    const [x,y]=map(p);
    svg+='<circle data-hit="'+i+'" style="touch-action:none;cursor:grab" cx="'+x+'" cy="'+y+'" r="'+(idx===i?11:9)+'" fill="#f7ce71" stroke="'+(idx===i?'white':'#122931')+'" stroke-width="3"/>';
    svg+='<text x="'+x+'" y="'+(y-16)+'" fill="white" font-size="16" text-anchor="middle">'+(i+1)+'</text>';
  }
  const scale=10**Math.floor(Math.log10(110/k));
  svg+='<path d="M18 389v6h'+(scale*k)+'v-6" stroke="white" fill="none"/><text x="18" y="380" fill="white" font-size="14">'+scale+' mm</text>';
  by('view').innerHTML=svg+'</svg>';
}
function changeSignal(fn){
  const data=structuredClone(geometry);
  const selected=fn(data.signal);
  render(data,by('caption').textContent,selected??idx);
}
by('point').onchange=e=>{idx=Number(e.target.value);coordinates();draw()};
by('move').onclick=guard(()=>changeSignal(s=>{s[idx]=[num('x'),num('y')]}));
by('add').onclick=guard(()=>changeSignal(s=>{
  const j=Math.min(s.length-1,idx+1);
  s.splice(j,0,s[j].map((v,k)=>(v+s[j-1][k])/2));return j;
}));
by('remove').onclick=guard(()=>changeSignal(s=>{s.splice(idx,1);return Math.min(s.length-1,idx)}));
function local(e){
  const svg=by('view').firstElementChild;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return [p.x,p.y];
}
by('view').onpointerdown=e=>{
  if(e.target.dataset.hit===undefined||drag||e.button!==0)return;
  const p=Number(e.target.dataset.hit);
  drag={el:e.target,p,id:e.pointerId};
  by('view').setPointerCapture(e.pointerId);
};
by('view').onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const [x,y]=local(e);
  drag.el.setAttribute('cx',x);drag.el.setAttribute('cy',y);
};
by('view').onpointerup=guard(e=>{
  if(drag?.id!==e.pointerId)return;
  const {p}=drag;drag=null;
  try{changeSignal(s=>{s[p]=map.back(local(e));return p})}finally{draw()}
});
by('view').onpointercancel=by('view').onlostpointercapture=()=>{if(drag){drag=null;draw()}};
by('show').onchange=by('coarse').onchange=draw;
by('grid').onchange=guard(()=>render(geometry,by('caption').textContent,idx));
by('examples').onclick=guard(e=>{
  const kind=e.target.dataset.case;
  if(!kind)return;
  const data=structuredClone(example);
  if(kind==='solid')data.holes=[];
  if(kind==='split'||kind==='thin')data.holes[0][0][1]=data.holes[0][1][1]=kind==='split'?-1:.25;
  render(data,e.target.innerText+' · 示例');
});
function zoneLabel(z){
  const count=(z.raw===z.count?'':z.raw+' → ')+z.count+' 点';
  return (z.valid?'可算':'不可算')+' · '+count+' · '+z.key+(z.reason?' · '+z.reason:'');
}
function selectZone(){
  const index=Number(by('plane').value),z=board.zoneInfo[index];
  const candidates=!z.valid?[]:by('covered').checked?ReturnPath.coveredSignals(board,index):board.signals.map((_,i)=>i);
  by('segment').innerHTML=options(candidates.map(i=>[i,board.signals[i].label]),candidates[0]);
  by('read').disabled=by('segment').disabled=!candidates.length;
  by('covered').disabled=!z.valid;
  by('zoneStatus').className=candidates.length?'muted':'notice';
  by('zoneStatus').textContent=z.valid?(candidates.length?z.count+' 点 · '+candidates.length+' 段可选':'无符合筛选的线段，可取消勾选或更换铜区。'):z.reason;
}
function presentBoard(input){
  board=input;
  const sorted=board.zoneInfo.slice().sort((a,b)=>Number(b.valid)-Number(a.valid));
  const usable=sorted.filter(z=>z.valid).length;
  by('zoneCount').textContent=usable+' / '+sorted.length+' 组可算。铜区最多 448 点，另留 2 点给信号。'+
    (board.repairs?'仅解析时补齐 '+board.repairs+' 处泪滴设置缺失的左括号，原文件未改。':'');
  by('zoneList').innerHTML=sorted.map(z=>'<p class="'+(z.valid?'good':'hot')+'">'+esc(zoneLabel(z))+'</p>').join('');
  by('plane').innerHTML=options(sorted.map(z=>[z.index,zoneLabel(z)]),sorted[0].index);
  by('covered').checked=false;
  by('selectors').hidden=false;
  selectZone();
  if(usable)read();
  else throw Error('本板暂无可计算组合，下方仍保留上一次结果。请查看轮廓列表并准备局部 JSON。');
}
by('plane').onchange=by('covered').onchange=guard(selectZone);
function read(){
  if(by('read').disabled)return;
  const [key,planes]=board.zones[+by('plane').value];
  const s=board.signals[+by('segment').value];
  render({planes,holes:[],signal:s.points},s.label+' → '+key);
}
by('read').onclick=guard(read);
by('apply').onclick=guard(()=>render(JSON.parse(by('data').value)));
by('snapshot').onclick=()=>save('projection.svg',by('view').firstElementChild.outerHTML);
by('save').onclick=()=>jsonFile('return-path',{...geometry,label:by('caption').textContent,cells:+by('grid').value,report});
loadFile((text,name)=>{
  if(/\.json$/i.test(name)){
    const data=JSON.parse(text);
    if([24,48,80].includes(data.cells))by('grid').value=data.cells;
    render(data,data.label||'载入的几何');
    by('selectors').hidden=true;
  }else{
    presentBoard(ReturnPath.readBoard(text));
  }
});
render(example,'开槽 · 示例');
