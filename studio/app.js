const rectangle=(x,y,x1,y1)=>[[x,y],[x1,y],[x1,y1],[x,y1]]
const make=(i=0)=>({planes:[rectangle(0,0,34,26)],holes:i===3?[]:[rectangle(16,[3,.25,-1][i],18,27)],signal:[[7,13],[27,13]],grid:60,idx:0,hole:-1,example:i})
let s=make(),cam,layer=164,zoom=1,pan=[0,0],topView=false,mode='edit',coarse=false,r,base,pcb,pending=null,step=.1
const report=()=>ReturnPath.analyse(s,s.grid)
const names=['开槽','窄桥','贯穿槽','整铜'],mm=v=>v==null?'未找到':v.toFixed(2)+' mm',diff=(v,u)=>v==null||u==null?'—':(v-u>0?'+':'')+mm(v-u)
const box=ps=>{let x=ps.map(p=>p[0]),y=ps.map(p=>p[1]),x0=Math.min(...x),y0=Math.min(...y);return {x:x0,y:y0,w:Math.max(...x)-x0,h:Math.max(...y)-y0}}
const lift=()=>topView?0:layer
const path=(ps,z=0)=>ps.map(([x,y])=>cam.p(x,y,z))
const rectHole=p=>p?.length===4&&p[0][0]===p[3][0]&&p[1][0]===p[2][0]&&p[0][1]===p[1][1]&&p[2][1]===p[3][1]
function picture(){
 const b=box(s.planes.flat()),L=lift(),W=b.w,H=b.h,x=b.x,y=b.y
 const scale=Math.min(842/(topView?W:.831*W+.556*H),(topView?558:554-L*.85)/(topView?H:.51*(.556*W+.831*H)))*zoom
 const u=scale*(topView?1:.831),v=scale*(topView?0:.556),twist=topView?1:.51
 const mid=[x+W/2,y+H/2]
 cam=iso(480-u*mid[0]+v*mid[1]+pan[0],331+L*.5-twist*(v*mid[0]+u*mid[1])+pan[1],u,v,twist)
 const Q=cam.p,F=ps=>ps.map(p=>Q(...p)),signal=path(s.signal,L),holes=s.holes.map(F),planes=s.planes.map(F)
 const baseShapes=(c,line='none')=>planes.map(t=>area(t,c,line).replace('polygon','polygon fill-rule="evenodd"')).join('')
 let m=defs+`<defs><mask id="copper" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000">${baseShapes('white')}${holes.map(a=>area(a,'black','none')).join('')}</mask><clipPath id="plate">${baseShapes('white')}</clipPath></defs>`
 m+=groupAt('translate(0 25)',baseShapes('#2a394f44'),'filter="url(#blur)"')
 for(let z=topView?0:13;z>=0;z-=3)m+=groupAt(`translate(0 ${z})`,baseShapes('#d5dbe3','#576677'))
 m+=baseShapes('url(#stripe)','#4f6171')
 let film=rect(-2000,-2000,5000,5000,'#edae78')
 const example=s.example!==null
 if(example){
  const pad=(a,b)=>pt(a,b,1.24,'#eceff2','stroke="#3b4855" stroke-width=".08"')+pt(a,b,.79,'url(#brass)')+pt(a,b,.33,'#424446')
  film+=groupAt(cam.tr(),[[2,2],[32,2],[2,24],[32,24]].map(p=>pad(...p)).join('')+rep(8,i=>pt(3+i*1.27,4.4,.22,'#fce3c0','stroke="#97582b" stroke-width=".06"')+pt(24+i*.99,21.5,.18,'#814c31'))+text(5,23,'GND   /   02','#82452b',.73,'start','letter-spacing=".13"')+rep(30,i=>line(`M${2+i} 25.65v${i%5?-.2:-.41}`,'#97572d',.046)))
 }
 m+=groupAt('',film,'mask="url(#copper)"')
 m+=groupAt('',holes.map(a=>area(a,'#5b718418','#884724',1.5)).join(''),'clip-path="url(#plate)"')
 const drawPath=(ps,c,w,dash='')=>ps.length?curve(F(ps),c,w,dash):''
 const [low,high]=r.results
 if(coarse)m+=drawPath(low.path,'#332d28',8,'stroke-dasharray="9 8"')
 m+=drawPath(high.path,'#fff3d6',10)+drawPath(high.path,'#164ea5',6.5)+drawPath(high.path,'#ecf4ff',1.6,'stroke-dasharray="2 11"')
 if(L){
  for(const [i,p] of s.signal.entries()){
   const a=Q(...p)
   m+=curve([a,signal[i]],'#34404f',1.45,'stroke-dasharray="4 5"')+pt(...a,5,'white','stroke="#174688" stroke-width="2"')
  }
  m+=groupAt(`translate(0 -${L})`,baseShapes('#d8e8f52d','#71879c'),'pointer-events="none"')
  if(example)m+=groupAt(cam.tr(L),[[2,2],[32,2],[2,24],[32,24]].map(p=>pt(...p,.73,'#f5faff86','stroke="#6b8194" stroke-width=".08"')).join('')+
   text(23,4,'SIGNAL    /    01','#445e79',.76)+rep(8,i=>line(`M${4+i*1.28} 4.8v1.45l-1.6 1.6v1.2`,'#3d567a55',.10)+rect(22+i*1.25,21,.6,1.8,'#617d9566'))+rect(3.5,2.42,10,1.7,'none',.2,'stroke="#687f9b76" stroke-width=".09"'),'pointer-events="none"')
 }
 if(!L)m+=curve(signal,'#ffffff',5)
 m+=curve(signal,'#973116',L?9:5)+curve(signal,'#fc6a32',L?6.4:3.6)+r.gaps.map(a=>curve(path(a,L),'#903711',10)+curve(path(a,L),'#ffef87',6)).join('')
 m+=curve(signal,'transparent',23,'data-drag="signal"')
 if(mode==='edit')holes.forEach((ps,i)=>{
  m+=area(ps,'#91502108',i===s.hole?'#8b4e26':'#80562f',1.25).replace('polygon',`polygon stroke-dasharray="4 5" data-drag="hole:${i}"`)
  ps.forEach(([a,b],j)=>{m+=rect(a-5.5,b-5.5,11,11,i===s.hole&&j===s.idx?'#153d76':'#fff',1,`stroke="#794e2b" stroke-width="1.6" data-drag="handle:${i}:${j}"`)})
 })
 signal.forEach(([a,b],i)=>{
  const end=i===0||i===signal.length-1
  m+=`<g data-drag="point:${i}">`+pt(a,b,end?13:9,'#e95427','stroke="#9b3b19" stroke-width="1.4"')+pt(a,b,end?6:4,'#fff')+(s.hole<0&&i===s.idx?pt(a,b,18,'none','stroke="#ae3c0c" stroke-dasharray="3 4"'):'')+text(a,b-25,i===0?'A':end?'B':i,'#93391d',17)+'</g>'
 })
 if(pending)m+=area(F(pending),'#fefff990','#8c481c',2)
 $('#art').innerHTML=m
}
function render(){
 r=report();picture()
 const [low,high]=r.results,p=s.hole<0?s.signal:s.holes[s.hole],a=p[s.idx]
 $('#presets').innerHTML=names.map((n,i)=>button(n,'sample:'+i,i===s.example)).join('')
 $('#view').innerHTML='<div class="group">'+button('分层','iso',!topView)+button('俯视','top',topView)+'</div>'+button('−','zoomout','','aria-label="缩小图纸"')+button(Math.round(zoom*100)+'%','center','','title="居中并恢复比例"')+button('＋','zoomin','','aria-label="放大图纸"')
 $('#tools').innerHTML=button('移动 / 拉伸','edit',mode==='edit')+button('＋ 画缺口','draw',mode==='draw')+button('＋ 走线拐点','corner',mode==='corner')
 $('#art').style.cursor=mode==='edit'?'move':'crosshair'
 $('#guide').textContent=mode==='edit'?'拖信号线整体移动，拖圆点改走线，拖方点改槽口。空白处平移，滚轮缩放。':mode==='draw'?'在下层铜面按住并拖出矩形，松开完成开槽。':'点选信号层任意位置，将拐点插入最近的线段。'
 const stat=(t,v)=>`<div class="stat"><span>${t}</span><b>${v}</b></div>`
 $('aside').innerHTML=`<section><div class="row apart"><h2>沿铜面绕多远</h2>${button(base?'更新对照':'记作对照','mark')}</div>
 <div class="measure">${high.length==null?'未找到':high.length.toFixed(2)+'<small> mm</small>'}</div>
 <p class="${r.unstable||r.missing?'orange':''}">${r.unstable?'两档结果有分歧，需复核铜区和网格。':high.reason?esc(high.reason):r.missing?'信号跨过缺口，蓝线是同层候选路径。':'信号投影未检出有长度的缺口。'}</p>
 ${stat('信号折线',mm(r.trace))+stat('投影缺铜',mm(r.missing))+stat('候选 − 信号',diff(high.length,r.trace))+(base?stat('相对上次对照',diff(high.length,base.length)):'')}</section>
 <section><div class="row apart"><h3>编辑几何</h3>${button('全部坐标','json')}</div>
 <div class="row"><select aria-label="图形" id="shape"><option value="-1">信号折线</option>${s.holes.map((v,i)=>`<option value="${i}" ${i===s.hole?'selected':''}>缺口 ${i+1}</option>`).join('')}</select>
 <select aria-label="选择顶点" id="node">${p.map((_,i)=>`<option value="${i}" ${i===s.idx?'selected':''}>顶点 ${i+1}</option>`).join('')}</select></div>
 <div class="fields">${num('坐标 X · mm','x',a[0],.1)+num('坐标 Y · mm','y',a[1],.1)}</div>
 <div class="row">${button('插入中点','insert')+button('删点','delete')+(s.hole>=0?button('填回此槽','remove'):button('重拉直线','straight'))}</div></section>
 <section><div class="row apart"><h3>网格复核</h3>${button('叠加粗网格路径','coarse',coarse)}</div>
 <div class="fields">${num('粗网格长边格数','grid',s.grid)}<label>拖动吸附 · mm<select id="snap" style="width:100%;display:block;margin-top:3px;padding:6px">${[.01,.1,.5,1].map(x=>`<option ${step===x?'selected':''}>${x}</option>`).join('')}</select></label></div>
 ${stat('粗 · '+mm(low.step),mm(low.length))+stat('细 · '+mm(high.step),mm(high.length))}</section>`
 $('#foot').innerHTML=`<b class="orange">━ 信号</b><b style="color:#1656a3">━ 候选</b><span><b style="background:#ffec8b;padding:0 5px">缺铜</b></span><label>分层 <input type="range" min="0" max="235" value="${layer}" ${topView?'disabled':''}></label>`
}
function revise(next){
 try{ReturnPath.validate(next);if(!Number.isInteger(next.grid)||next.grid<8||next.grid>96)throw Error('长边格数需为 8 至 96 的整数')}
 catch(e){note(e.message);render();return false}
 remember();s=next;render();return true
}
function editPoint(d,p){
 const ps=d.hole<0?d.signal:d.holes[d.hole]
 if(d.hole>=0&&rectHole(ps)){
  // Keep opposite corners fixed while stretching a rectangular slot.
  for(let i=0;i<4;i++){
   if(i%2===d.idx%2&&i!==d.idx)continue
   if([0,3].includes(i)===[0,3].includes(d.idx))ps[i][0]=p[0]
   if((i<2)===(d.idx<2))ps[i][1]=p[1]
  }
 } else ps[d.idx]=p
}
const snap=x=>round(Math.round(x/step)*step)
const xy=(e,z=0)=>{let [x,y]=pos(e);return inView(x,y+z,cam).map(snap)}
function down(e){
 if(mode==='corner'){
  const p=xy(e,lift()),next=structuredClone(s)
  let best=Infinity,m=1
  for(let i=1;i<s.signal.length;i++){
   const [x,y]=s.signal[i-1],u=s.signal[i][0]-x,v=s.signal[i][1]-y,f=clamp(((p[0]-x)*u+(p[1]-y)*v)/(u*u+v*v||1),0,1),d=Math.hypot(x+u*f-p[0],y+v*f-p[1])
   if(d<best){best=d;m=i}
  }
  next.signal.splice(m,0,p);next.idx=m;next.hole=-1;mode='edit';return revise(next)
 }
 const [k,a,b]=(mode==='draw'?'draw':e.target.closest('[data-drag]')?.dataset.drag||'pan').split(':')
 if(k==='point'||k==='signal'){s.hole=-1;s.idx=+a||0}
 if(k==='hole'||k==='handle'){s.hole=+a;s.idx=+b||0}
 drag={k,p:xy(e),origin:pos(e),pan,old:structuredClone(s)}
 if(k!=='pan')render()
}
function move(e){
 const {k,p,origin,old}=drag,[x,y]=xy(e),[u,v]=pos(e)
 if(k==='pan'){pan=[u-origin[0]+drag.pan[0],v-origin[1]+drag.pan[1]];return picture()}
 if(k==='draw'){pending=rectangle(p[0],p[1],x,y);return picture()}
 const next=structuredClone(old),ps=next.hole<0?next.signal:next.holes[next.hole]
 const offset=([a,b])=>[round(a+x-p[0]),round(b+y-p[1])]
 if(k==='point'||k==='handle')editPoint(next,offset(ps[next.idx]))
 else ps.forEach((a,i)=>ps[i]=offset(a))
 try{ReturnPath.validate(next);s=next;render()}catch(err){note(err.message)}
}
function up(){
 if(drag.k==='draw'){
  mode='edit'
  if(pending){
   let next=structuredClone(s);next.hole=next.holes.length;next.holes.push(pending);pending=null;next.idx=0;revise(next)
  }else note('请按住并拖出有宽度的缺口。')
 }else if(JSON.stringify(s)!==JSON.stringify(drag.old)){undo.push(drag.old);redo=[]}
}

function action(k,n){
 let next=structuredClone(s),ps=next.hole<0?next.signal:next.holes[next.hole]
 if(k==='zoomin'||k==='zoomout'){zoom=clamp(zoom*(k==='zoomin'?1.2:1/1.2),.45,3.2);return render()}
 if(k==='save')return save('return-path.json',{planes:s.planes,holes:s.holes,signal:s.signal,cells:s.grid,report:r})
 if(k==='export')return save('stack.svg',new Blob([$('#art').outerHTML],{type:'image/svg+xml'}))
 if(k==='json')return dial('<h2>铜区、缺口与走线</h2><p>坐标使用毫米，每个轮廓按顺序填入各个顶点。请使用简单多边形。</p><textarea rows="13">'+JSON.stringify({planes:s.planes,holes:s.holes,signal:s.signal})+'</textarea><p id="err"></p>'+button('应用','apply','main'))
 if(k==='open')return $('input[type=file]').click()
 if(k==='apply'||k==='board'){
  try{
   const a=k==='apply'?JSON.parse($('textarea').value):{planes:pcb.zones[+$('#zone').value][1],holes:[],signal:pcb.signals[+$('#segment').value].points}
   load(a);$('dialog').close()
  }catch(e){$('#err').textContent=e.message}
  return
 }
 if(k==='iso'||k==='top'||k==='center'){if(k!=='center')topView=k==='top';pan=[0,0];zoom=1;return render()}
 if(['edit','corner','draw'].includes(k)){mode=k;return render()}
 if(k==='coarse'){coarse=!coarse;return render()}
 if(k==='mark'){base={length:r.results[1].length};note('已记录细网格路径 '+mm(base.length));return render()}
 if(k==='sample'||k==='reset'){
  mode='edit';pan=[0,0];zoom=1;next=make(+n||0)
  if(k==='reset'){topView=false;layer=164;base=null;coarse=false}
 }
 if(k==='insert'){
  const i=next.hole===-1?Math.min(next.idx,ps.length-2):next.idx
  const a=ps[i],b=ps[(i+1)%ps.length]
  next.idx=i+1;ps.splice(i+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2])
 }
 if(k==='delete'){ps.splice(next.idx,1);next.idx=Math.max(0,next.idx-1)}
 if(k==='remove'){next.holes.splice(next.hole,1);next.hole=-1;next.idx=0}
 if(k==='straight'){next.signal=[ps[0],ps.at(-1)];next.idx=0}
 revise(next)
}
function load(data){
 const {planes,holes,signal}=data
 ReturnPath.validate({planes,holes,signal})
 zoom=1;pan=[0,0];mode='edit'
 const grid=Number.isInteger(data.cells)&&data.cells>=8&&data.cells<=96?data.cells:60
 revise({...make(),planes,holes,signal,grid,example:null})
}
$('aside').onchange=e=>{
 const a=e.target,v=+a.value,next=structuredClone(s)
 if(a.id==='shape'){s.hole=v;s.idx=0;return render()}
 if(a.id==='node'){s.idx=v;return render()}
 if(a.id==='snap'){step=v;return}
 if(!a.value)return render()
 if(a.dataset.edit==='grid')next.grid=v
 else{
  const p=[...(s.hole<0?s.signal:s.holes[s.hole])[s.idx]]
  p[a.dataset.edit==='x'?0:1]=v
  editPoint(next,p)
 }
 revise(next)
}
$('#foot').oninput=e=>{if(e.target.type==='range'){layer=+e.target.value;picture()}}
$('#art').onwheel=e=>{e.preventDefault();zoom=clamp(zoom*(e.deltaY>0?.91:1.1),.45,3.2);picture();$('#view [data-do="center"]').textContent=Math.round(zoom*100)+'%'}
$('input[type=file]').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
  if(f.size>8388608)throw Error('文件不能超过 8 MiB')
  const str=await f.text()
  if(!/\.kicad_pcb$/i.test(f.name))return load(JSON.parse(str))
  pcb=ReturnPath.readBoard(str)
  const zones=pcb.zoneInfo.map((z,i)=>z.valid?`<option value="${i}">${esc(z.key)}</option>`:'').join('')
  if(!zones||!pcb.signals.length)throw Error('未发现支持的已铺铜区域和信号段。')
  dial('<h2>选择已铺铜区域和单段信号</h2><p>只读取已保存的 filled_polygon。忽略过孔、弧段及其他层。</p><select id="zone">'+zones+'</select> <select id="segment">'+pcb.signals.map((z,i)=>`<option value="${i}">${esc(z.label)}</option>`).join('')+'</select><p id="err"></p>'+button('载入选择','board','main'))
 }catch(err){note(err.message)}finally{e.target.value=''}
}
hook()

