import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {TAU, V, clamp, lerp} from './util.js';
import {Materials, Parts, applyVertexColor} from './materials.js';
import {HullSculptor} from './hull-sculptor.js';
import {collectFitPoints, visibleBounds} from './fit.js';

function normalizeForMerge(g,needsColor){
  let out=g.clone();
  if(out.index){const n=out.toNonIndexed();out.dispose();out=n;}
  for(const k of Object.keys(out.attributes))if(!['position','normal','uv','color'].includes(k))out.deleteAttribute(k);
  if(!out.attributes.uv)out.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(out.attributes.position.count*2),2));
  if(!out.attributes.normal)out.computeVertexNormals();
  if(needsColor&&!out.attributes.color)applyVertexColor(out,'#ffffff');
  if(!needsColor&&out.attributes.color)out.deleteAttribute('color');
  return out;
}

function batchStatics(root){
  root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),buckets=new Map(),remove=[],old=new Set();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.userData.live)return;
    for(let q=o.parent;q&&q!==root;q=q.parent)if(q.userData.live)return;
    const g=normalizeForMerge(o.geometry,Boolean(o.material.vertexColors));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    const key=o.material.uuid+':'+o.castShadow+':'+o.receiveShadow;
    if(!buckets.has(key))buckets.set(key,{material:o.material,cast:o.castShadow,receive:o.receiveShadow,geos:[]});
    buckets.get(key).geos.push(g);remove.push(o);old.add(o.geometry);
  });
  remove.forEach(o=>o.removeFromParent());old.forEach(g=>g.dispose());
  for(const b of buckets.values()){
    const geo=mergeGeometries(b.geos,false);b.geos.forEach(g=>g.dispose());
    if(!geo)throw new Error('A static assembly could not be merged.');
    const mesh=new THREE.Mesh(geo,b.material);mesh.name=b.material.name;mesh.castShadow=b.cast;mesh.receiveShadow=b.receive;root.add(mesh);
  }
}

export function disposeVessel(v){if(!v)return;const geos=new Set(),mats=new Set(v.m?.all||[]),tex=new Set(v.m?.textures||[]);v.root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m));if(o.isInstancedMesh)o.dispose();});for(const m of mats){for(const value of Object.values(m))if(value?.isTexture)tex.add(value);m.dispose();}geos.forEach(g=>g.dispose());tex.forEach(t=>t.dispose());v.root.removeFromParent();}

export class VesselBuilder{
  constructor(d){this.dna=d;this.root=new THREE.Group();this.root.name=`KEEL / ${d.name}`;this.m=new Materials(d);this.p=new Parts(this.root);this.hull=new HullSculptor(d,d.tier===4?{B:d.B*.48}:{});this.hulls=[this.hull];this.r=d.stream('outfitting');this.fitR=d.stream('fine-fitout:'+d.revision);this.animators=[];this.hitTargets=[];this.hitBoxes=[];this.roofs=[];this.lights=[];this.colliders=[];this.railAudit=[];this.equipment=new Set();this.parts=[];this.radarRange=6;this.steering=0;this.throttle=.42;this.layoutFits=false;this.doors=[];}
  addHitBox(parent,center,size,action){
    if(!action)return;
    const min=V(center[0]-size[0]*.5,center[1]-size[1]*.5,center[2]-size[2]*.5);
    const max=V(center[0]+size[0]*.5,center[1]+size[1]*.5,center[2]+size[2]*.5);
    this.hitBoxes.push({parent,box:new THREE.Box3(min,max),action});
  }
  solveArrangement(){
    const d=this.dna;if(d.tier===0)return;const margin=Math.min(.4,this.hull.B*.055),desired=d.bridgeW,baseFactor=d.levels?1.14:1.04,len=d.bridgeL*(d.levels?1.1:1.03);
    for(let reduction=1;reduction>=.48;reduction-=.035)for(let k=0;k<=18;k++){
      const z=lerp(d.bridgeZ,d.L*.015,k/18),w=Math.min(desired*reduction,(this.hull.B-margin*2)/baseFactor),plan=this.p.footprint(w*baseFactor,len,.12);let fits=true;
      for(let j=0;j<plan.length;j++){const a=plan[j],b=plan[(j+1)%plan.length];for(let n=0;n<=5;n++){const x=lerp(a[0],b[0],n/5),zz=z+lerp(a[1],b[1],n/5);if(Math.abs(zz)>d.L*.46||Math.abs(x)+margin>this.hull.measure(zz).width)fits=false;}}
      if(fits){this.W=w;this.D=d.bridgeL;this.H=d.bridgeH;this.houseW=w*baseFactor;this.houseL=len;this.bridgeZ=z;this.layoutFits=true;return;}
    }throw new Error('The bridge footprint could not be fitted safely inside the deck.');
  }
  build(){
    const d=this.dna;this.solveArrangement();
    // Original primitive craft path: a wooden open shell, then the skiff outfitter.
    if(d.tier===0)this.hull.shell(this.p,this.m.wood,this.root);
    else this.hull.build(this.p,this.m,this.root,false);
    if(d.tier===0)this.skiff();else{if(d.tier===4)this.multihull();this.rails(this.hull);this.livery();this.superstructure();this.propulsion();this.deckEquipment();this.safety();this.fishingRig();this.deckHardware();}
    if(d.tier>0)this.lifeAboard();
    this.identity();
    this.parts=d.tier===0?[
      {name:'Hull form',detail:`${d.L.toFixed(1)} m / ${d.material}`},
      {name:'Keel & skeg',detail:'faired displacement line'},
      {name:'Rowing rig',detail:'bronze oarlocks, feathering oars'},
      {name:'Timber frames',detail:'steam-bent ribs'},
      ...(d.cost>4200?[{name:'Outboard engine',detail:'tiller steered'}]:[])
    ]:[{name:'Continuous hull',detail:'Welded stem, closed transom, shared deck boundary'},{name:'Bow and rails',detail:'Unbroken perimeter, no attached bulb'},{name:'Surface-mounted fittings',detail:'Aligned to the true shell normal'},{name:'Bridge fit-out',detail:d.finish+' / revision '+d.revision},{name:'Navigation suite',detail:'Chartplotter, X-band radar, echo sounder'}];
    let detachedBulbs=0;this.root.traverse(o=>{if(o.geometry?.type==='SphereGeometry'&&o.userData.isHull)detachedBulbs++;});this.bowAudit={detachedBulbs};
    const moving=[];this.root.traverse(o=>{if(o.isGroup&&o.userData.live)moving.push(o);});for(const group of moving.reverse())batchStatics(group);batchStatics(this.root);
    this.root.scale.setScalar(d.scale);this.root.userData={engine:'KEEL 2.0',cost:d.cost,seed:d.seed,dna:d.id,name:d.name,finish:d.finish,revision:d.revision,conceptOnly:true};this.root.updateMatrixWorld(true);this.bounds=visibleBounds(this.root);this.fitPoints=collectFitPoints(this.root,this.bounds);this.drawDisplays(0);return this;
  }
  liveGroup(name,parent=this.root,pos=[0,0,0],action=null){const g=new THREE.Group();g.name=name;g.userData.live=true;g.position.set(...pos);if(action){g.userData.action=action;this.hitTargets.push(g);}parent.add(g);return g;}
  rails(h,parent=this.root){
    const p=this.p,m=this.m,d=this.dna,u=clamp(d.L/38,.62,2.7),height=clamp(.9+d.L*.001,.9,1.3),r=.026*u;
    const railGeos=[];
    const addRailGeo=geo=>{
      const g=normalizeForMerge(geo,true);
      applyVertexColor(g,m.rail.color);
      railGeos.push(g);
      geo.dispose();
    };
    const pushPost=(x,y,z)=>{
      const postGeo=new THREE.CylinderGeometry(r,r,height,6,1,true);
      postGeo.translate(x,y+height*.5,z);
      addRailGeo(postGeo);
    };
    for(const hh of [height,height*.48]){
      const pts=h.perimeter(1,hh,.045*u);
      const{geo,audit}=p.pipeGeometry(pts,hh===height?r:r*.76,true,42,hh===height?6:5);
      addRailGeo(geo);
      if(audit)this.railAudit.push(audit);
    }
    // Measure side rail arc length so post spacing is strictly >= 0.35 m.
    let sideLen=0,prev=h.point(0,1,1);
    for(let i=1;i<=16;i++){const cur=h.point(i/16,1,1);sideLen+=cur.distanceTo(prev);prev=cur;}
    const maxBySpacing=Math.max(2,Math.floor(sideLen/.35));
    const posts=Math.min(40,maxBySpacing,Math.max(8,Math.ceil(h.L/1.45)));
    for(const side of [-1,1])for(let i=0;i<posts;i++){
      const t=i/posts,s=h.section(t),v=h.point(t,1,side);
      v.x-=side*Math.min(.045*u,s.width*.2);
      pushPost(v.x,v.y,v.z);
    }
    const stem=h.point(1,1);
    pushPost(stem.x,stem.y,stem.z);
    const stern=h.section(0),sternXs=stern.width*.5>=.35?[-.5,0,.5]:[0];
    for(const x of sternXs)pushPost(x*stern.width,stern.sheer,stern.z);
    const mergedRail=mergeGeometries(railGeos,false);
    railGeos.forEach(g=>g.dispose());
    const railMesh=p.mesh(mergedRail,m.matPaint,[0,0,0],null,parent);
    railMesh.name='Unbroken bow-to-transom rail';
    const gunwale=p.pipe(h.perimeter(1,.025,.02*u),.07*u,m.dark,parent,true,42,6);
    this.railAudit.push(gunwale.userData.pathAudit);
  }
  livery(){
    const h=this.hull,p=this.p,m=this.m,d=this.dna,u=clamp(d.L/38,.5,2.5),s=d.liveryScheme||'accent';
    const add=(q,r,mat)=>{const mesh=p.pipe(h.perimeter(q,0,0),r*u,mat,this.root,true,40,4);this.railAudit.push(mesh.userData.pathAudit);};
    if(s==='accent'||s==='two'||s==='checker')add(.865,.052,m.accent);
    if(s==='two')add(.74,.03,m.rail);
    if(s==='boot'){add(.62,.06,m.body);add(.56,.025,m.dark);}
    if(s==='checker'){const n=Math.round(clamp(d.L/2.2,8,30));for(let i=0;i<n;i++){if(i%2)continue;const t=.08+.84*i/n;for(const side of[-1,1]){const g=new THREE.Group();this.root.add(g);this.attach(g,t,.78,side,.01);p.box(d.L*.84/n*.9,d.F*.16,.012,0,0,0,m.body,g);}}}
    const plate=m.label('K-'+d.id,'#dde2d4',null,8);p.label('K-'+d.id,d.L*.11,d.L*.017,0,d.F*.42,h.section(0).z-.10*u,plate,this.root,[0,Math.PI,0]);
  }
  attach(g,t,q,side,offset=.015){const h=this.hull,n=h.normal(t,q,side);g.position.copy(h.point(t,q,side).addScaledVector(n,offset));g.quaternion.setFromUnitVectors(V(0,0,1),n);return g;}
  identity(){
    const d=this.dna,h=this.hull,p=this.p,m=this.m,w=d.L*.19,hh=w*.095,tc=.73,yc=d.F*.66,mat=m.label(d.name.toUpperCase(),d.tier===0?'#eee5d0':d.palette.body);
    for(const side of [-1,1]){
      const pos=[],uv=[],ids=[],steps=16;
      for(let i=0;i<=steps;i++)for(let j=0;j<2;j++){const t=tc+(i/steps-.5)*w/d.L*side,y=yc+(j-.5)*hh,s=h.section(t),q=clamp((y-s.bottom)/(s.sheer-s.bottom),.05,.97),v=h.point(t,q,side).addScaledVector(h.normal(t,q,side),.016);pos.push(...v.toArray());uv.push(1-i/steps,j);}
      for(let i=0;i<steps;i++){const a=i*2;ids.push(a,a+1,a+2,a+1,a+3,a+2);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ids);g.computeVertexNormals();
      const mesh=p.mesh(g,mat);mesh.name='Conformal hull lettering';mesh.castShadow=false;
    }
  }
  superstructure(){
    const d=this.dna,p=this.p,m=this.m,W=this.W,D=this.D,H=this.H,z=this.bridgeZ,base=this.p.footprint(this.houseW,this.houseL,.12);let low=Infinity,high=-Infinity;
    for(const a of base){low=Math.min(low,this.hull.deckHeight(z+a[1],a[0]));high=Math.max(high,this.hull.deckHeight(z+a[1],a[0]));}low=Math.min(low,this.hull.deckHeight(z));high=Math.max(high,this.hull.deckHeight(z));
    const cr=d.stream('casing'),casingH=(d.tier>=3?3.15:d.tier===2?2.25:.16)*(d.tier>=2?cr.range(.72,1.28):1),top=high+casingH,g=new THREE.Group();g.position.z=z;g.name='Deck-conforming bridge foundation';this.root.add(g);
    p.slab(base,low-.16,top-low+.16,m.body,g,.025);p.slab(this.p.footprint(this.houseW+.12,this.houseL+.12,.12),top-.02,.11,m.body,g,.025);p.slab(base.map(a=>[a[0]*1.002,a[1]*1.002]),low+.15,.08,m.accent,g,.01);
    if(d.levels){const count=clamp(Math.floor(D/1.6),2,5);for(const side of [-1,1])for(let j=0;j<count;j++){const zz=lerp(-D*.30,D*.30,j/(count-1)),x=side*(this.houseW*.5+.024),y=top-casingH*.46;p.box(.04,.56,.76,x,y,zz,m.dark,g);for(let k=0;k<4;k++)p.box(.067,.025,.69,x+side*.016,y-.18+k*.12,zz,m.metal,g,[0,0,side*.4]);}this.stairs(-W*.32,z-this.houseL*.5-1.05,high,casingH,.68);}
    this.bridgeFloor=top+.13;const cabin=new THREE.Group();cabin.name='Finely fitted walk-in wheelhouse';cabin.position.set(0,this.bridgeFloor,z);this.root.add(cabin);this.bridge=cabin;this.cabin(cabin);
    this.mast();this.equipment.add('Continuous displacement hull and fitted deck');this.equipment.add(d.cabinStyle==='console'?'Open center-console helm':d.cabinStyle==='pilothouse'?'Compact '+d.finish+' pilothouse':'Full walk-in '+d.finish+' wheelhouse');this.equipment.add('Live radar, chartplotter and echo sounder');this.equipment.add(d.cabinStyle==='console'?'T-top, leaning post and rod rockets':'Sculpted helm and suspension seating');this.equipment.add(d.cabinStyle==='console'?'Mooring cleats and deck hardware':'Fitted joinery, chart table and almanacs');
  }
  stairs(x,z,y,height,width){const p=this.p,m=this.m,n=Math.ceil(height/.24),run=2.1;for(let i=0;i<n;i++)p.box(width,.07,run/n+.035,x,y+(i+1)*height/n,z-run/2+i*run/n,m.metal,this.root);for(const s of [-1,1]){p.rod([x+s*width*.46,y+.1,z-run/2],[x+s*width*.46,y+height,z+run/2],.034,m.dark);p.rod([x+s*width*.46,y+.93,z-run/2],[x+s*width*.46,y+height+.9,z+run/2],.024,m.rail);for(let k=0;k<=3;k++)p.rod([x+s*width*.46,y+height*k/3,z-run/2+run*k/3],[x+s*width*.46,y+height*k/3+.9,z-run/2+run*k/3],.02,m.rail);}}
  mast(){
    const d=this.dna,p=this.p,m=this.m,u=clamp(d.L/38,.7,2.6),g=this.roofs[0],y=(this.roofMount?.y??this.H+.12*u)+.04*u,h=clamp(d.L*.12,2.2,10),z=-this.D*.16;
    // Use matPaint color-tagged variants on the removable roof so roof geometry merges into <= 3 draw calls.
    const rDark={material:m.matPaint,color:m.dark.color};
    const rMetal={material:m.matPaint,color:m.metal.color};
    const rRubber={material:m.matPaint,color:m.rubber.color};
    p.cylinder(.055*u,.13*u,h,0,y+h*.5,z,m.body,g,null,10);p.cylinder(.17*u,.22*u,.10*u,0,y,z,rDark,g,null,10);
    for(const s of [-1,1]){p.rod([s*this.W*.22,y+.1,z],[0,y+h*.58,z],.034*u,m.body,g,6);p.rod([0,y+h*.85,z],[s*this.W*.32,y+.1,-this.D*.30],.008*u,rMetal,g,6);p.rod([s*1.05*u,y+h*.59,z],[s*1.05*u,y+h*.59+1.2*u,z],.012*u,rDark,g,6);}
    p.round(2.5*u,.09*u,.15*u,0,y+h*.59,z,m.body,g,.03*u);
    if(d.radarStyle==='array'){
      const radar=this.liveGroup('Rotating navigation scanner',g,[0,y+h*.45,z+1.20*u]);
      p.round(.38*u,.22*u,.32*u,0,.1*u,0,m.body,radar,.05*u);
      p.round(1.9*u,.13*u,.19*u,0,.30*u,0,m.rail,radar,.045*u);
      p.box(1.65*u,.028*u,.012*u,0,.30*u,.099*u,rDark,radar);
      this.animators.push({kind:'radar',object:radar,speed:.45});
    }else{
      const rx=0,ry=y+h*.45,rz=z+1.20*u;
      p.round(.38*u,.22*u,.32*u,rx,ry+.1*u,rz,m.body,g,.05*u);
      p.cylinder(.43*u,.43*u,.12*u,rx,ry+.24*u,rz,rDark,g,null,12);
      p.sphere(.46*u,.30*u,.46*u,rx,ry+.33*u,rz,m.rail,g);
    }
    p.round(.22*u,.06*u,1.2*u,0,y+h*.45-.04*u,z+.60*u,m.body,g,.016*u);p.rod([0,y+h*.2,z],[0,y+h*.45,z+1.20*u],.035*u,m.body,g,6);
    // Pennant on masthead (merged with roof paint for 0 extra draw calls)
    p.box(.02*u,.43*u,.68*u,.02*u,y+h*.85,z-.34*u,m.accent,g);
    p.cylinder(.09*u,.13*u,.15*u,0,y+h+.05*u,z,rDark,g,null,10);p.cylinder(.075*u,.075*u,.07*u,0,y+h+.15*u,z,m.led,g,null,8);
    // Navigation sidelights mounted on the mast yardarm:
    for(const side of [-1,1]){
      const yardX=side*1.18*u,yardY=y+h*.59;
      p.round(.08*u,.11*u,.07*u,yardX,yardY+.06*u,z,rDark,g,.01*u);
      p.cylinder(.034*u,.034*u,.06*u,yardX,yardY+.06*u,z+.01*u,side===1?m.green:m.port,g,[Math.PI/2,0,0],8);
    }
    if(d.tier>=2)for(const side of [-1,1]){const sx=side*this.W*.30,sz=-this.D*.30,eh=1.8*u;p.cylinder(.16*u,.22*u,eh,sx,y+eh*.5,sz,m.body,g,null,10);p.cylinder(.18*u,.18*u,.16*u,sx,y+eh*.76,sz,m.accent,g,null,10);p.cylinder(.175*u,.175*u,.16*u,sx,y+eh-.05*u,sz,rRubber,g,null,10);p.torus(.17*u,.012*u,sx,y+eh+.03*u,sz,rMetal,g,[Math.PI/2,0,0],TAU,6,12);}
    if(d.tier>=3)for(const side of [-1,1]){p.cylinder(.5*u,.5*u,.13*u,side*this.W*.31,this.H+.22,-this.D*.25,rDark,g,null,12);p.sphere(.5*u,.52*u,.5*u,side*this.W*.31,this.H+.38,-this.D*.25,m.rail,g);}
  }
  propulsion(){
    const d=this.dna,p=this.p,m=this.m;if(d.tier===1){this.outboard();return;}const R=Math.min(d.B*.085,d.D*.32),z=-d.L*.505,y=-d.D*.74;
    for(const side of [-1,1]){
      const x=side*this.hull.B*.19;
      p.rod([x,-d.D*.49,-d.L*.365],[x,y,z],R*.075,m.chrome);p.rod([x,-d.D*.38,z+R*.5],[x,y,z+.08],R*.075,m.dark);
      const prop=new THREE.Group();prop.position.set(x,y,z);this.root.add(prop);this.propeller(prop,R,side);
      const rudder=new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(R*.6,-R*.1),new THREE.Vector2(R*.74,-R*1.5),new THREE.Vector2(-R*.35,-R*1.5),new THREE.Vector2(-R*.3,-R*.3)]);
      const mesh=p.mesh(new THREE.ExtrudeGeometry(rudder,{depth:R*.06,bevelEnabled:true,bevelSize:R*.025,bevelThickness:R*.025,bevelSegments:1,steps:1}),m.bottom,[x,y+R*.75,z-R*.48],[0,Math.PI/2,0]);
      mesh.name='Faired rudder';p.rod([x,y+R*.9,z-R*.45],[x,-d.D*.16,z-R*.45],R*.035,m.metal);
    }this.equipment.add('Twin bronze screws and faired rudders');
  }
  propeller(g,R,hand=1){
    const p=this.p,m=this.m;
    p.cylinder(R*.16,R*.22,R*.55,0,0,0,m.bronze,g,[Math.PI/2,0,0],10);p.sphere(R*.16,R*.16,R*.23,0,0,-R*.32,m.bronze,g);
    for(let k=0;k<this.dna.propellerBlades;k++){
      const pos=[],uv=[],ids=[],nr=6,nc=4;
      for(let i=0;i<=nr;i++){const t=i/nr,rr=lerp(R*.16,R,t),chord=R*(.5*Math.sin(Math.PI*lerp(.10,.99,t))+.035),sweep=R*.24*t*t;for(let j=0;j<=nc;j++){const c=(j/nc-.5)*chord;pos.push(c*Math.cos(.4)+sweep,rr,c*Math.sin(.4)*hand+Math.sin(j/nc*Math.PI)*R*.025);uv.push(j/nc,t);}}
      for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){const a=i*(nc+1)+j,b=a+nc+1;ids.push(a,b,a+1,a+1,b,b+1);}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ids);geo.computeVertexNormals();
      const blade=p.mesh(geo,m.blade,[0,0,0],null,g);blade.rotation.z=k*TAU/this.dna.propellerBlades;
    }
  }
  outboard(){
    const d=this.dna,p=this.p,m=this.m,u=clamp(d.L/13,.6,1.4),n=d.cost>80000?2:1;
    for(let i=0;i<n;i++){
      const x=n===1?0:(i-.5)*d.B*.30,z=-d.L*.515,y=this.hull.deckHeight(-d.L*.49);
      p.round(.49*u,.68*u,.68*u,x,y+.10*u,z,m.dark,this.root,.12*u);p.round(.50*u,.09*u,.54*u,x,y+.23*u,z-.03*u,m.body,this.root,.03*u);p.round(.11*u,.95*u,.18*u,x,y-.61*u,z+.04*u,m.dark,this.root,.03*u);p.cylinder(.08*u,.1*u,.33*u,x,y-1.07*u,z,m.dark,this.root,[Math.PI/2,0,0],10);
      const g=new THREE.Group();g.position.set(x,y-1.07*u,z-.19*u);this.root.add(g);this.propeller(g,.17*u);
      p.round(.28*u,.20*u,.43*u,x,y-.10*u,z+.40*u,m.metal,this.root,.025*u);
    }this.equipment.add(n===2?'Twin commercial outboards':'Single commercial outboard');
  }
  deckEquipment(){
    const d=this.dna,p=this.p,m=this.m,u=clamp(d.L/38,.5,2.8),workZ=d.forward?-d.L*.27:d.L*.24,deck=this.hull.deckHeight(workZ);
    this.windlass(0,this.hull.deckHeight(d.L*.34),d.L*.34,u);
    for(const z of [-d.L*.425,d.L*.32])for(const s of [-1,1]){const x=s*this.hull.measure(z).width*.74,y=this.hull.deckHeight(z,x);p.box(.46*u,.07*u,.26*u,x,y+.06,z,m.dark,this.root);for(const dx of [-.13,.13]){p.cylinder(.05*u,.06*u,.25*u,x+dx*u,y+.20*u,z,m.metal,this.root,null,8);p.cylinder(.075*u,.075*u,.04*u,x+dx*u,y+.33*u,z,m.chrome,this.root,null,8);}}
    if(d.tier===1){p.round(d.B*.43,.36*u,d.L*.095,0,deck+.18*u,workZ,m.body,this.root,.06*u);p.box(d.B*.44,.045*u,d.L*.096,0,deck+.38*u,workZ,m.wood,this.root);this.ropeCoil(d.B*.22,deck+.035,workZ,.22*u);return;}
    const span=Math.min(this.hull.B*.62,5.5*u),R=.7*u;
    const winch=new THREE.Group();winch.position.set(0,deck+.95*u,workZ);this.root.add(winch);
    p.cylinder(R,R,span*.66,0,0,0,m.net,winch,[0,0,Math.PI/2],12);
    for(const s of [-1,1]){p.cylinder(R*1.14,R*1.14,.11*u,s*span*.35,0,0,m.accent,winch,[0,0,Math.PI/2],12);p.box(.16*u,1.22*u,1.16*u,s*span*.39,deck+.61*u,workZ,m.accent,this.root);p.box(.6*u,.12*u,1.45*u,s*span*.39,deck+.06*u,workZ,m.dark,this.root);}
    for(let j=0;j<8;j++)p.torus(R+.01,.022*u,-span*.31+j*span*.62/7,0,0,m.rope,winch,[0,Math.PI/2,0],TAU,4,10);
    const hatchZ=workZ*.43,hatchY=this.hull.deckHeight(hatchZ);
    if(Math.abs(hatchZ-this.bridgeZ)>this.D*.6){p.box(this.hull.B*.32,.15*u,d.L*.07,0,hatchY+.09*u,hatchZ,m.dark,this.root);p.box(this.hull.B*.30,.13*u,d.L*.065,0,hatchY+.22*u,hatchZ,m.body,this.root);for(const s of [-1,1])for(const e of [-1,1])p.box(.12*u,.06*u,.25*u,s*this.hull.B*.13,hatchY+.31*u,hatchZ+e*d.L*.021,m.metal,this.root);}
    if(d.forward){const gz=-d.L*.405,gy=this.hull.deckHeight(gz),gw=this.hull.measure(gz).width*1.66,gh=clamp(d.L*.13,3.5,13);for(const s of [-1,1]){p.box(.60*u,.15*u,.82*u,s*gw*.5,gy+.08*u,gz,m.dark,this.root);p.rod([s*gw*.5,gy+.1,gz],[s*gw*.47,gy+gh,gz+.28*u],.12*u,m.accent);p.rod([s*gw*.5,gy+.1,gz+1.3*u],[s*gw*.47,gy+gh*.72,gz+.2*u],.055*u,m.accent);for(let i=0;i<6;i++)p.rod([s*gw*.5-.12*u,gy+.3+i*gh*.13,gz-.13*u],[s*gw*.5+.12*u,gy+.3+i*gh*.13,gz-.13*u],.016*u,m.metal);}p.box(gw*.95,.27*u,.34*u,0,gy+gh,gz+.28*u,m.accent,this.root);for(const s of [-1,1]){p.torus(.18*u,.045*u,s*gw*.23,gy+gh-.25*u,gz+.28*u,m.dark,this.root,[0,Math.PI/2,0],TAU,5,10);p.rod([s*gw*.23,gy+gh-.25*u,gz+.28*u],[s*gw*.2,deck+R*1.6,workZ],.012*u,m.rope);}}
    this.crane(this.hull.B*.27,this.hull.deckHeight(workZ*.63),workZ*.63,u);this.crates(-this.hull.B*.28,this.hull.deckHeight(workZ*.72),workZ*.72,u);this.ropeCoil(this.hull.B*.24,deck+.03,workZ-.7*u,.29*u);this.equipment.add('Hydraulic crane and powered trawl winch');this.equipment.add('Hold hatch, ventilated fish boxes and mooring gear');
    if(d.tier>=3){const zz=-d.L*.37,yy=this.hull.deckHeight(zz)+.12,ww=this.hull.B*.65,ll=d.L*.115;p.slab(this.p.footprint(ww,ll,.16),yy,.12,m.dark);const mat=m.label('H','#e1e3cc',null,1,500);p.label('H',Math.min(ww,ll)*.62,Math.min(ww,ll)*.62,0,yy+.135,zz,mat,this.root,[-Math.PI/2,0,0]);p.torus(Math.min(ww,ll)*.40,.045*u,0,yy+.14,zz,m.rail,this.root,[Math.PI/2,0,0],TAU,6,16);this.equipment.add('Stern landing platform and communications domes');}
  }
  crane(x,y,z,u){
    const p=this.p,m=this.m,g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.PI-.4;this.root.add(g);
    p.cylinder(.39*u,.47*u,.16*u,0,.08*u,0,m.dark,g,null,10);p.cylinder(.34*u,.34*u,.08*u,0,.20*u,0,m.metal,g,null,10);
    p.round(.50*u,1.15*u,.55*u,0,.78*u,0,m.accent,g,.06*u);
    const a=[0,1.32*u,0],b=[0,2.9*u,.95*u],c=[0,3.3*u,2.75*u];
    p.rod(a,b,.14*u,m.accent,g,6);p.rod(b,c,.105*u,m.accent,g,6);
    for(const q of [a,b]){p.cylinder(.19*u,.19*u,.5*u,...q,m.dark,g,[0,0,Math.PI/2],10);p.cylinder(.09*u,.09*u,.515*u,...q,m.metal,g,[0,0,Math.PI/2],8);}
    p.rod([.15*u,1.4*u,.02*u],[.15*u,2.5*u,.75*u],.07*u,m.dark,g,6);p.rod([.15*u,2*u,.4*u],[.15*u,2.72*u,.86*u],.034*u,m.chrome,g,6);
    p.pipe([[.20*u,.3*u,0],[.2*u,1.6*u,.1*u],[.19*u,2.95*u,.96*u],[.16*u,3.35*u,2.7*u]],.018*u,m.rubber,g,false,10,4);
    const hook=new THREE.Group();hook.position.set(...c);g.add(hook);
    p.rod([0,0,0],[0,-1.25*u,0],.011*u,m.rope,hook,6);p.torus(.095*u,.024*u,0,-1.32*u,0,m.dark,hook,[0,0,.55],Math.PI*1.67,6,12);
    this.r.range(0,6); // preserve outfitting PRNG stream
  }
  windlass(x,y,z,u){
    const p=this.p,m=this.m;
    p.round(1.02*u,.11*u,.67*u,x,y+.07,z,m.dark,this.root,.04*u);
    for(const s of [-1,1]){p.round(.10*u,.39*u,.4*u,x+s*.38*u,y+.25*u,z,m.body,this.root,.025*u);p.cylinder(.17*u,.17*u,.28*u,x+s*.25*u,y+.4*u,z,m.metal,this.root,[0,0,Math.PI/2],10);p.cylinder(.21*u,.21*u,.05*u,x+s*.39*u,y+.4*u,z,m.dark,this.root,[0,0,Math.PI/2],10);}
    p.round(.33*u,.25*u,.36*u,x,y+.41*u,z,m.accent,this.root,.05*u);
    for(let k=0;k<9;k++){const zz=z+.3*u+k*.10*u,yy=this.hull.deckHeight(zz)+.04;p.torus(.033*u,.010*u,x,yy,zz,m.metal,this.root,k%2?[0,Math.PI/2,0]:[Math.PI/2,0,0],TAU,4,8);}
    for(const s of [-1,1]){const g=new THREE.Group();this.root.add(g);this.attach(g,.855,.75,s,.022*u);p.torus(.115*u,.027*u,0,.24*u,0,m.dark,g,null,TAU,5,10);p.rod([0,.15*u,.015*u],[0,-.35*u,.025*u],.031*u,m.metal,g,6);p.rod([-.22*u,-.16*u,.025*u],[0,-.38*u,.025*u],.034*u,m.dark,g,6);p.rod([.22*u,-.16*u,.025*u],[0,-.38*u,.025*u],.034*u,m.dark,g,6);for(const e of [-1,1])p.box(.12*u,.16*u,.03*u,e*.19*u,-.18*u,.03*u,m.dark,g,[0,0,e*-.45]);}
  }
  ropeCoil(x,y,z,r,parent=this.root){
    const pts=[];
    for(let i=0;i<28;i++){const a=i*1.35,rr=r*lerp(.35,1,i/27);pts.push([x+Math.cos(a)*rr,y+.018,z+Math.sin(a)*rr]);}
    this.p.pipe(pts,.012*clamp(r/.25,.5,2),this.m.rope,parent,false,28,4);
  }
  crates(x,y,z,u){
    const p=this.p,m=this.m;
    for(let ix=0;ix<2;ix++)for(let level=0;level<3;level++){
      const xx=x+ix*.72*u,yy=y+level*.34*u;
      p.box(.62*u,.045*u,.48*u,xx,yy+.035*u,z,m.bookMats[0]);
      for(const s of [-1,1])for(let k=0;k<2;k++){p.box(.62*u,.055*u,.026*u,xx,yy+.12*u+k*.14*u,z+s*.23*u,m.bookMats[0]);p.box(.025*u,.055*u,.48*u,xx+s*.30*u,yy+.12*u+k*.14*u,z,m.bookMats[0]);}
      for(const a of [-1,1])for(const b of [-1,1])p.box(.035*u,.30*u,.035*u,xx+a*.29*u,yy+.18*u,z+b*.22*u,m.bookMats[0]);
    }
  }
  safety(){
    const d=this.dna,p=this.p,m=this.m,u=clamp(d.L/38,.55,2.4);
    for(const s of [-1,1]){
      const g=new THREE.Group();
      if(d.cabinStyle==='console'){const t=clamp(this.bridgeZ/d.L+.5,.05,.95),n=this.hull.normal(t,.96,s);g.position.copy(this.hull.point(t,.96,s).addScaledVector(n,.035*u));g.quaternion.setFromUnitVectors(V(0,0,1),n);}
      else{g.position.set(s*(this.W*.5+.06),this.bridgeFloor+.65,this.bridgeZ-this.D*.24);g.rotation.y=s*Math.PI/2;}
      this.root.add(g);
      p.torus(.255*u,.065*u,0,0,0,m.orange,g,null,TAU,6,14);
      for(let k=0;k<4;k++)p.torus(.255*u,.067*u,0,0,0,m.rail,g,[0,0,k*Math.PI/2-.13],.26,4,4);
      p.torus(.345*u,.008*u,0,0,-.018*u,m.rope,g,null,TAU,4,10);
      p.rod([-.2*u,-.19*u,-.08*u],[.2*u,-.19*u,-.08*u],.02*u,m.metal,g,6);
      for(let i=0;i<3;i++){const t=.12+i*.11,h=this.hull.section(t),v=this.hull.point(t,.91,s),yy=Math.max(.25*u,h.sheer-.55*u);v.x+=s*.08*u;p.rod([v.x,h.sheer+.05,v.z],[v.x,yy+.19*u,v.z],.01*u,m.rope,this.root,5);p.cylinder(.11*u,.11*u,.48*u,v.x,yy,v.z,m.rubber,this.root,null,8);}
      const zz=this.bridgeZ-this.D*.37,xs=s*this.hull.measure(zz).width*.76,yy=this.hull.deckHeight(zz,xs)+.28*u;
      if(Math.abs(xs)+.28*u<this.hull.measure(zz).width){p.mesh(new THREE.CapsuleGeometry(.25*u,.67*u,2,10),m.rail,[xs,yy,zz],[Math.PI/2,0,0]);for(const e of [-1,1]){p.torus(.26*u,.016*u,xs,yy,zz+e*.22*u,m.dark,this.root,null,TAU,4,10);p.box(.58*u,.06*u,.12*u,xs,yy-.26*u,zz+e*.22*u,m.metal,this.root);}}
    }
    for(const side of [-1,1])for(const t of [.725,.77]){const g=new THREE.Group();this.root.add(g);this.attach(g,t,.63,side,.015);p.torus(.105*u,.019*u,0,0,0,m.bronze,g,null,TAU,4,10);p.cylinder(.088*u,.088*u,.015*u,0,0,0,m.glass,g,[Math.PI/2,0,0],10);}
    this.equipment.add('Rail-mounted life rings and capsule life rafts');
  }
  fishingRig(){this.buildRig(clamp(this.dna.L/35,.65,3.1),2,3);}
  // Original KEEL fishing rig: paired outrigger booms + gunwale rod holders.
  buildRig(u,outriggerSides=2,holders=3){
    const d=this.dna,p=this.p,m=this.m,G=d.outrigger;
    if(d.tier===0)return;
    const g=this.liveGroup('Fishing rod rig');this.rigGroup=g;this.rigNodes=[];
    this.outriggerAudit=[];this.rodAudit=[];
    // Plain child groups inside rigGroup merge into 1 single draw call via matDark with vertex colors.
    const node=(b)=>{const n=new THREE.Group();n.position.set(...b);g.add(n);this.rigNodes.push(n);return n;};
    const rigMat=color=>({material:m.matDark,color});
    const rmDark=rigMat(m.dark.color),rmMetal=rigMat(m.metal.color),rmRubber=rigMat(m.rubber.color),rmRope=rigMat(m.rope.color),rmOrange=rigMat(m.orange.color);
    const Ls=Math.min(d.L,24),Bs=Math.min(d.B,7.5),reach=Bs*.40*G.reach,lift=Ls*.24*G.lift;
    for(const side of (outriggerSides?[-1,1]:[])){
      const z=-d.L*.12,s=this.hull.measure(z),b=[side*s.width*.86,this.hull.deckHeight(z)+.06,z];
      p.cylinder(.07*u,.09*u,.12*u,b[0],b[1]+.06*u,b[2],rmDark,g,null,8);
      const n=node(b),tip=[side*reach,lift,-Ls*.18];
      if(G.style==='carbon'){
        p.rod([0,0,0],tip,.022*u,rmDark,n,6);
        for(let k=1;k<5;k++){const t=k/5;p.torus(.035*u,.008*u,tip[0]*t,tip[1]*t,tip[2]*t,rmMetal,n,null,TAU,5,8);}
      }else if(G.style==='telescopic'){
        const a=tip.map(v=>v*.45),bb=tip.map(v=>v*.78);
        p.rod([0,0,0],a,.032*u,rmMetal,n,6);p.rod(a,bb,.022*u,rmMetal,n,6);p.rod(bb,tip,.014*u,rmMetal,n,6);
        p.cylinder(.04*u,.04*u,.06*u,...a,rmDark,n,null,8);p.cylinder(.03*u,.03*u,.05*u,...bb,rmDark,n,null,8);
      }else{
        const heel=[side*reach*.15,lift*.10,Ls*.05];
        p.rod([0,0,0],tip,.028*u,rmMetal,n,6);p.rod(heel,tip,.02*u,rmMetal,n,6);p.rod(heel,[0,0,0],.02*u,rmMetal,n,6);
        for(let k=1;k<5;k++){const t=k/5;p.rod([tip[0]*t,tip[1]*t,tip[2]*t],[lerp(heel[0],tip[0],t),lerp(heel[1],tip[1],t),lerp(heel[2],tip[2],t)],.01*u,rmMetal,n,6);}
