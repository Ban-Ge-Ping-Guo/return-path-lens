'use strict';
const ReturnPath=(()=>{
  const pcb=typeof module==='undefined'?PCB:require('./pcb');
  const EPS=1e-8;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const cross=(u,v)=>u[0]*v[1]-u[1]*v[0];
  const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const length=path=>path.slice(1).reduce((s,p,i)=>s+dist(p,path[i]),0);
  function validate({planes,holes,signal}){
    if(!Array.isArray(planes)||!planes.length||!Array.isArray(holes))throw Error('需提供 planes 铜区与 holes 缺口数组。');
    let count=0;
    for(const p of [...planes,...holes,signal]){
      if(!Array.isArray(p)||p.length<(p===signal?2:3)||p.some(pt=>!Array.isArray(pt)||pt.length!==2||
        !pt.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000)))throw Error('坐标请用毫米 [x,y]。铜区至少三点，信号线至少两点。');
      if(p!==signal&&Math.abs(p.reduce((a,v,i)=>a+cross(v,p[(i+1)%p.length]),0))<EPS)throw Error('多边形面积为零。');
      count+=p.length;
    }
    if(count>450||signal.length>80)throw Error('请先裁取局部，轮廓与信号线共限 450 点，信号线最多 80 点。');
    if(length(signal)<EPS)throw Error('信号长度为零。');
  }
  // Even-odd membership supports a single KiCad contour bridged to an inner ring.
  function contains(point,poly){
    let inside=false;
    const [x,y]=point;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [ax,ay]=poly[j],[bx,by]=poly[i];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    return inside;
  }
  function build(data){
    validate(data);
    const polys=[...data.planes,...data.holes];
    const edges=polys.flatMap(p=>p.map((a,i)=>{
      const b=p[(i+1)%p.length];
      return {poly:p,a,b,dx:b[0]-a[0],dy:b[1]-a[1],lo:Math.min(a[0],b[0]),hi:Math.max(a[0],b[0]),top:Math.min(a[1],b[1]),bottom:Math.max(a[1],b[1])};
    }));
    const interior=p=>data.planes.some(poly=>contains(p,poly))&&!data.holes.some(poly=>contains(p,poly));
    // Exclude points on boundaries. A touch at a corner is not a usable bridge.
    function copper(p){
      if(!interior(p))return false;
      const boundary=new Set();
      const [x,y]=p;
      for(const e of edges)if(x>=e.lo-EPS&&x<=e.hi+EPS&&y>=e.top-EPS&&y<=e.bottom+EPS&&
        Math.abs((x-e.a[0])*e.dy-(y-e.a[1])*e.dx)<EPS)boundary.add(e.poly);
      if(!boundary.size)return true;
      if(data.holes.some(h=>boundary.has(h)))return false;
      return data.planes.some(poly=>!boundary.has(poly)&&contains(p,poly));
    }
    function cuts(a,b){
      const delta=sub(b,a),marks=[0,1];
      const lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]),top=Math.min(a[1],b[1]),bottom=Math.max(a[1],b[1]);
      for(const e of edges){
        if(e.hi<lo-EPS||e.lo>hi+EPS||e.bottom<top-EPS||e.top>bottom+EPS)continue;
        const edge=[e.dx,e.dy],off=sub(e.a,a);
        const det=cross(delta,edge);
        if(Math.abs(det)<EPS){
          if(Math.abs(cross(off,delta))<EPS){
            const axis=Math.abs(delta[0])>Math.abs(delta[1])?0:1;
            for(const v of [e.a,e.b]){
              const t=(v[axis]-a[axis])/delta[axis];
              if(t>0&&t<1)marks.push(t);
            }
          }
          continue;
        }
        const t=cross(off,edge)/det,u=cross(off,delta)/det;
        if(t>0&&t<1&&u>=-EPS&&u<=1+EPS)marks.push(t);
      }
      return marks.sort((x,y)=>x-y);
    }
    function gaps(a,b){
      const m=cuts(a,b),out=[];
      for(let i=1;i<m.length;i++){
        if(m[i]-m[i-1]>EPS&&!copper(at(a,b,(m[i]+m[i-1])/2)))
          out.push([at(a,b,m[i-1]),at(a,b,m[i])]);
      }
      return out;
    }
    function clear(a,b){
      if(dist(a,b)<EPS)return copper(a);
      const m=cuts(a,b);
      // Do not jump a slot even if it is thinner than a single cell.
      for(let i=1;i<m.length;i++){
        if(m[i]-m[i-1]>EPS&&!copper(at(a,b,(m[i]+m[i-1])/2)))return false;
        if(i<m.length-1&&!copper(at(a,b,m[i])))return false;
      }
      return true;
    }
    const direct=data.signal.slice(1).flatMap((b,i)=>gaps(data.signal[i],b));
    return {copper,clear,direct};
  }
  // Binary heap with lazy removal of superseded costs.
  class Heap{
    a=[];
    push(item){
      const h=this.a;let i=h.length;
      while(i>0){
        const j=(i-1)>>1;
        if(h[j][0]<=item[0])break;
        h[i]=h[j];i=j;
      }
      h[i]=item;
    }
    pop(){
      const h=this.a,first=h[0],tail=h.pop();
      let i=0;
      while(2*i+1<h.length){
        let j=2*i+1;
        if(j+1<h.length&&h[j+1][0]<h[j][0])j++;
        if(h[j][0]>=tail[0])break;
        h[i]=h[j];i=j;
      }
      if(h.length)h[i]=tail;
      return first;
    }
  }
  function route(data,geom,n){
    const start=data.signal[0],finish=data.signal.at(-1);
    const xs=data.planes.flat().map(p=>p[0]),ys=data.planes.flat().map(p=>p[1]);
    const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
    const step=Math.max(w,h)/n;
    if(!geom.copper(start)||!geom.copper(finish))return {step,path:[],reason:'端点未落在铜区内部'};
    if(geom.clear(start,finish))return {step,path:[start,finish]};
    const cols=Math.ceil(w/step),rows=Math.ceil(h/step);
    const size=cols*rows,point=i=>[x0+(i%cols+.5)*step,y0+(Math.floor(i/cols)+.5)*step];
    const cost=new Float64Array(size).fill(Infinity),prev=new Int32Array(size).fill(-1);
    const seen=new Uint8Array(size),state=new Int8Array(size),heap=new Heap();
    const open=i=>state[i]||(state[i]=geom.copper(point(i))?1:-1);
    for(let i=0;i<size;i++){
      const p=point(i),d=dist(start,p);
      if(d<=step*2&&open(i)>0&&geom.clear(start,p)){
        cost[i]=d;heap.push([d+dist(p,finish),i]);
      }
    }
    while(heap.a.length){
      const [,i]=heap.pop();
      if(seen[i])continue;
      seen[i]=1;
      const p=point(i),x=i%cols;
      if(dist(p,finish)<=step*2&&geom.clear(p,finish)){
        const raw=[finish];
        for(let j=i;j>=0;j=prev[j])raw.push(point(j));
        raw.push(start);raw.reverse();
        const path=[start];
        // Bounded string pulling. Check the entire segment before shortening.
        for(let j=1;j<raw.length;j++){
          let k=Math.min(j+16,raw.length-1);
          while(k>j&&!geom.clear(path.at(-1),raw[k]))k--;
          path.push(raw[k]);j=k;
        }
        return {path,step};
      }
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const j=i+dx+dy*cols;
        if(x+dx<0||x+dx>=cols||j<0||j>=size||seen[j])continue;
        const d=cost[i]+step*(dx&&dy?Math.SQRT2:1);
        if(cost[j]<=d||open(j)<0)continue;
        const q=point(j);
        if(!geom.clear(p,q))continue;
        cost[j]=d;prev[j]=i;
        heap.push([d+dist(q,finish),j]);
      }
    }
    return {step,path:[],reason:'此网格未找到路径'};
  }
  function analyse(data,n=60){
    if(!Number.isInteger(n)||n<8||n>96)throw Error('网格长边格数须为 8–96 的整数。');
    const g=build(data),runs=[n,2*n].map(k=>route(data,g,k));
    const results=runs.map(r=>({...r,length:r.path.length?length(r.path):null}));
    const [a,b]=results.map(r=>r.length);
    return {results,gaps:g.direct,missing:g.direct.reduce((s,p)=>s+length(p),0),trace:length(data.signal),
      unstable:(a===null)!==(b===null)||(a!==null&&Math.abs(a-b)>0.05*Math.max(a,b))};
  }
  function readBoard(text){
    const {all,one,parse,xy}=pcb,board=parse(text);
    const names=new Map(all(board,'net').map(a=>[a[1],a[2]||a[1]]));
    const net=x=>one(x,'net_name')[1]||names.get(one(x,'net')[1])||one(x,'net')[1]||'?';
    const zones=new Map();
    for(const z of all(board,'zone'))for(const f of all(z,'filled_polygon')){
      const layer=one(f,'layer')[1]||one(z,'layer')[1];
      if(!layer||!layer.endsWith('.Cu'))continue;
      const key=layer+' · '+net(z);
      if(!zones.has(key))zones.set(key,[]);
      zones.get(key).push(all(one(f,'pts'),'xy').map(a=>a.slice(1,3).map(Number)));
    }
    const signals=all(board,'segment').map((s,i)=>({
      label:(i+1)+' · '+one(s,'layer')[1]+' · '+net(s),points:[xy(s,'start'),xy(s,'end')]
    }));
    if(!zones.size||!signals.length)throw Error('请先在 KiCad 重新填充铜区并保存。需要 filled_polygon 和直线 segment。');
    return {zones:[...zones],signals};
  }
  return {analyse,build,readBoard,validate};
})();
if(typeof module!=='undefined')module.exports=ReturnPath;
