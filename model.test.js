'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('./model');
const demo=require('./example.json');
const run=(holes,n=48)=>M.analyse({...demo,holes},n);
test('unbroken reference follows the straight line',()=>{
  const r=run([]);
  assert.equal(r.missing,0);assert.equal(r.results[0].length,20);
});
test('slot gives an exact projection gap and a feasible detour',()=>{
  const r=M.analyse(demo,48),g=M.build(demo);
  assert.deepEqual(r.gaps,[[[16,13],[18,13]]]);
  const lower=2*Math.hypot(9,10)+2;
  for(const {path,length} of r.results){
    assert.ok(length>=lower&&length<lower+1.5);
    assert.ok(path.slice(1).every((b,i)=>g.clear(path[i],b)));
  }
});
test('a subcell break cannot be crossed on either grid',()=>{
  const r=run([[[16,-1],[16.0001,-1],[16.0001,27],[16,27]]]);
  assert.ok(Math.abs(r.missing-.0001)<1e-9);
  assert.deepEqual(r.results.map(x=>x.length),[null,null]);
});
test('narrow bridge is flagged as resolution dependent',()=>{
  const r=run([[[16,.25],[18,.25],[18,27],[16,27]]]);
  assert.equal(r.unstable,true);
  assert.equal(r.results[0].length,null);assert.ok(r.results[1].length>20);
});
test('overlapping sheets are a union, islands cannot touch only at a corner',()=>{
  const box=(x,y)=>[[x,y],[x+6,y],[x+6,y+6],[x,y+6]];
  const trial=(x,y)=>M.analyse({planes:[box(0,0),box(x,y)],signal:[[2,2],[x+3,y+3]],holes:[]},24);
  assert.equal(trial(5,0).results[0].length,Math.hypot(6,1));
  assert.equal(trial(6,6).results[0].length,null);
});
test('PCB reads actual fills, excludes unfilled zone sketches',()=>{
  const b=M.readBoard(`(kicad_pcb (version 20240108)
 (net 1 "GND") (net 2 "OUT")
 (zone (layer "B.Cu") (net 1)
   (polygon (pts (xy 0 0)(xy 12 0)(xy 12 9)(xy 0 9)))
   (filled_polygon (layer "B.Cu") (pts (xy 0 0)(xy 8 0)(xy 8 9)(xy 0 9))))
 (segment (start 1 2) (end 10 2) (layer "F.Cu") (net 2)))`);
  assert.equal(b.zones[0][0],'B.Cu · GND');
  assert.equal(b.signals[0].label,'1 · F.Cu · OUT');
  const r=M.analyse({planes:b.zones[0][1],signal:b.signals[0].points,holes:[]});
  assert.equal(r.missing,2);
  assert.match(r.results[0].reason,/端点/);
  assert.throws(()=>M.readBoard('(kicad_pcb (zone (polygon)))'));
});
test('multi-leg gaps and invalid inputs',()=>{
  const r=M.analyse({...demo,signal:[[7,13],[27,13],[27,15],[7,15]]});
  assert.equal(r.missing,4);assert.equal(r.trace,42);
  assert.throws(()=>M.analyse({...demo,signal:[[0,0],[0,0]]}));
  assert.throws(()=>M.analyse(demo,99));
});
