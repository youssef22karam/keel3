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

export function batchStatics(root){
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
 constructor(d){this.dna=d;this.root=new THREE.Group();this.root.name=`KEEL / ${d.name}`;this.m=new Materials(d);this.p=new Parts(this.root);this.hull=new HullSculptor(d,d.multi?{B:d.B*.48}:{});this.hulls=[this.hull];this.r=d.stream('outfitting');this.fitR=d.stream('fine-fitout:'+d.revision);this.animators=[];this.hitTargets=[];this.hitBoxes=[];this.roofs=[];this.lights=[];this.colliders=[];this.railAudit=[];this.occupied=[];this.equipment=new Set();this.parts=[];this.radarRange=6;this.steering=0;this.throttle=.42;this.layoutFits=true;this.doors=[];this.unit=1;}
  addHitBox(parent,center,size,action){
    if(!action)return;
    const min=V(center[0]-size[0]*.5,center[1]-size[1]*.5,center[2]-size[2]*.5);
    const max=V(center[0]+size[0]*.5,center[1]+size[1]*.5,center[2]+size[2]*.5);
    this.hitBoxes.push({parent,box:new THREE.Box3(min,max),action});
  }
  liveGroup(name,parent=this.root,pos=[0,0,0],action=null){const g=new THREE.Group();g.name=name;g.userData.live=true;g.position.set(...pos);if(action){g.userData.action=action;this.hitTargets.push(g);}parent.add(g);return g;}
  attach(g,t,q,side,offset=.015){const h=this.hull,n=h.normal(t,q,side);g.position.copy(h.point(t,q,side).addScaledVector(n,offset));g.quaternion.setFromUnitVectors(V(0,0,1),n);return g;}
  stairs(x,z,y,height,width){const p=this.p,m=this.m,n=Math.ceil(height/.24),run=2.1;for(let i=0;i<n;i++)p.box(width,.07,run/n+.035,x,y+(i+1)*height/n,z-run/2+i*run/n,m.metal,this.root);for(const s of [-1,1]){p.rod([x+s*width*.46,y+.1,z-run/2],[x+s*width*.46,y+height,z+run/2],.034,m.dark);p.rod([x+s*width*.46,y+.93,z-run/2],[x+s*width*.46,y+height+.9,z+run/2],.024,m.rail);for(let k=0;k<=3;k++)p.rod([x+s*width*.46,y+height*k/3,z-run/2+run*k/3],[x+s*width*.46,y+height*k/3+.9,z-run/2+run*k/3],.02,m.rail);}}
  mast(){
    const d=this.dna,p=this.p,m=this.m,u=clamp(d.L/38,.7,2.6),g=this.roofs[0],y=(this.roofMount?.y??this.H+.12*u)+.04*u,h=clamp(d.L*.12,2.2,10)*d.mastK,z=-this.D*.16;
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
    if(d.tier>=2&&!this.hasFunnel)for(const side of [-1,1]){const sx=side*this.W*.30,sz=-this.D*.30,eh=1.8*u;p.cylinder(.16*u,.22*u,eh,sx,y+eh*.5,sz,m.body,g,null,10);p.cylinder(.18*u,.18*u,.16*u,sx,y+eh*.76,sz,m.accent,g,null,10);p.cylinder(.175*u,.175*u,.16*u,sx,y+eh-.05*u,sz,rRubber,g,null,10);p.torus(.17*u,.012*u,sx,y+eh+.03*u,sz,rMetal,g,[Math.PI/2,0,0],TAU,6,12);}
    if(d.tier>=3)for(const side of [-1,1]){p.cylinder(.5*u,.5*u,.13*u,side*this.W*.31,this.H+.22,-this.D*.25,rDark,g,null,12);p.sphere(.5*u,.52*u,.5*u,side*this.W*.31,this.H+.38,-this.D*.25,m.rail,g);}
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
  trinket(x,y,z,u,g,r,kind=null,interior=false){
    const p=this.p,m=this.m,mats=[m.ceramic,m.metal,m.bronze,m.orange,m.accent,m.dark,m.red,m.rubber],mat=r.pick(mats),k=kind??r.int(0,4);
    if(k<=1){
      const h=r.range(.07,.30)*u,n=r.int(4,8),base=r.range(.025,.085)*u,freq=r.range(.5,2.2),amp=r.range(-.45,.55),neck=r.range(.25,1);
      const segs=Math.min(12,r.pick([6,8,12,28])),hasCap=r.next()>.45,capH=hasCap?r.range(.01,.03)*u:0,capMat=hasCap?r.pick(mats):null,hasHandle=r.next()>.7;
      if(interior&&Math.max(h,base*2)<.15)return;
      const pts=[new THREE.Vector2(0,0)];
      for(let i=0;i<=n;i++){const t=i/n;let w=base*(1+Math.sin(t*Math.PI*freq)*amp);if(t>.7)w*=lerp(1,neck,(t-.7)/.3);pts.push(new THREE.Vector2(Math.max(.004*u,w),t*h));}
      pts.push(new THREE.Vector2(0,h));
      p.mesh(new THREE.LatheGeometry(pts,segs),mat,[x,y,z],null,g);
      if(hasCap&&(!interior||capH>=.15)){const top=pts[pts.length-2].x;p.cylinder(top*1.08,top*1.08,capH,x,y+h,z,capMat,g,null,10);}
      if(hasHandle&&!interior)p.torus(base*.6,.004*u,x+base*1.1,y+h*.55,z,mat,g,[0,0,Math.PI/2],TAU,5,10);
    }else if(k===2){
      const w=r.range(.10,.42)*u,h=r.range(.05,.26)*u,dd=r.range(.08,.32)*u,yaw=r.range(-.7,.7),rad=Math.min(w,h,dd)*r.range(.05,.35);
      const hasTop=r.next()>.4,topFrac=hasTop?r.range(.3,.6):0,hasBand=r.next()>.6,bandMat=hasBand?r.pick(mats):null;
      if(interior&&Math.max(w,h,dd)<.15)return;
      p.round(w,h,dd,x,y+h/2,z,mat,g,rad,[0,yaw,0]);
      if(hasTop&&!interior)p.round(w*topFrac,.018*u,.028*u,x,y+h+.01*u,z,m.dark,g,.007*u,[0,yaw,0]);
      if(hasBand&&!interior)p.round(w*1.01,h*.12,dd*1.01,x,y+h*.72,z,bandMat,g,.004*u,[0,yaw,0]);
    }else if(k===3){
      let yy=y;const c=r.int(2,5);
      for(let i=0;i<c;i++){
        const w=r.range(.11,.26)*u,h=r.range(.018,.06)*u,dScale=r.range(.6,1.3),ox=r.range(-.01,.01)*u,bm=r.pick(m.bookMats),rotY=r.range(-.45,.45);
        if(!interior||Math.max(w,h,w*dScale)>=.15)p.round(w,h,w*dScale,x+ox,yy+h/2,z,bm,g,.004*u,[0,rotY,0]);
        yy+=h;
      }
    }else{
      const w=r.range(.16,.30)*u,h=r.range(.22,.38)*u,dd=r.range(.08,.16)*u,cm=r.pick([m.red,m.orange,m.accent,m.dark]);
      if(interior&&Math.max(w,h,dd)<.15)return;
      p.round(w,h,dd,x,y+h/2,z,cm,g,.02*u);
      p.rod([x-w*.3,y+h+.03*u,z],[x+w*.1,y+h+.03*u,z],.012*u,m.dark,g,6);
      if(!interior)p.cylinder(.018*u,.022*u,.06*u,x+w*.32,y+h+.02*u,z,m.dark,g,[0,0,-.4],8);
    }
  }
  openConsole(g){
    const d=this.dna,p=this.p,m=this.m,W=this.W,D=this.D,H=this.H,u=H/2.2,h=this.hull,z=this.bridgeZ;
    const dw=Math.min(W,h.measure(z).half*1.15),dd=D;
       const cwid=dw*.78,cdep=.55*u,cz=dd*.22;
    p.round(cwid,.78*u,cdep,0,.39*u,cz,m.console,g,.05*u);
    p.round(cwid*1.02,.05*u,cdep+.07*u,0,.80*u,cz,m.top,g,.02*u);
    p.round(cwid*.88,.028*u,.02*u,0,.835*u,cz-cdep*.52,m.trim,g,.008*u);
    const scr=d.screenCount>=2?2:1,sw=Math.min(.58*u,(cwid-.1*u)/scr*.8);
    for(let i=0;i<scr;i++)this.monitor(i===0?'radar':'chart',(i-(scr-1)/2)*(sw+.09*u),.84*u+sw*.3,cz+.02*u,sw,sw*.66,u,g);
    const hx=d.helmSide*cwid*.30;
    if(d.steeringStyle!=='sport'){this.steeringWheel(hx,.98*u,cz-cdep*.5-.30*u,u,g);p.rod([hx,.64*u,cz-cdep*.42],[hx,.98*u,cz-cdep*.5-.28*u],.045*u,m.dark,g,6);}
    const thPos=[-d.helmSide*cwid*.36,.82*u,cz-.16*u],th=new THREE.Group();th.position.set(...thPos);g.add(th);
    p.round(.13*u,.03*u,.17*u,0,0,0,m.chrome,th,.015*u);p.rod([0,.02*u,.04*u],[0,.25*u,-.08*u],.013*u,m.chrome,th,6);p.round(.052*u,.042*u,.095*u,0,.26*u,-.085*u,m.rubber,th,.02*u);
    this.addHitBox(g,[thPos[0],thPos[1]+.14*u,thPos[2]],[.24*u,.32*u,.28*u],'throttle');
    this.compass(hx-d.helmSide*.3*u,.83*u,cz-.1*u,u,g);
    const lz=cz-1.2*u;
    p.round(cwid*.72,.52*u,.42*u,0,.30*u,lz,m.dark,g,.05*u);p.round(cwid*.68,.10*u,.38*u,0,.57*u,lz,m.leather,g,.045*u);p.round(cwid*.68,.42*u,.10*u,0,.88*u,lz-.15*u,m.leather,g,.04*u,[-.12,0,0]);
    this.colliders.push({x:0,z:cz,w:cwid+.2*u,d:cdep+.5*u},{x:0,z:lz,w:cwid*.8,d:.6*u});
    const ttop=this.liveGroup('T-top frame and canvas',g);this.roofs.push(ttop);this.roof=ttop;
    const tMetal={material:m.matPaint,color:m.metal.color},tDark={material:m.matPaint,color:m.dark.color};
    const tw=cwid*1.3,td=dd*1.45,ty=H*.95;
    for(const sx of[-1,1])for(const sz of[-1,1])p.rod([sx*tw*.42,.035*u,cz+sz*td*.42],[sx*tw*.40,ty,cz+sz*td*.42],.024*u,tMetal,ttop,6);
    const fp=[[-tw*.5,ty,cz-td*.5],[tw*.5,ty,cz-td*.5],[tw*.5,ty,cz+td*.5],[-tw*.5,ty,cz+td*.5]];
    p.frame(fp,.024*u,tMetal,ttop,true);
    p.slab(fp.map(a=>[a[0]*.96,a[2]*.96]),ty+.015*u,.028*u,tDark,ttop,.02*u);
    this.roofMount={width:tw*.70,z:cz-td*.24,y:ty+.043*u,u};ttop.userData.mountSurface='T-top canopy';
    for(let k=0;k<4;k++){const rx=lerp(-tw*.32,tw*.32,k/3);p.cylinder(.032*u,.036*u,.28*u,rx,ty+.14*u,cz+td*.44,tDark,ttop,[-.2,0,0],8);}
    p.cylinder(.05*u,.07*u,.5*u,0,ty+.25*u,cz,m.body,ttop,null,10);
    const bowSec=this.hull.section(.985),bowY=bowSec.sheer+this.hull.capH+.012*u;
    p.round(.09*u,.028*u,.11*u,0,bowY,bowSec.z,m.chrome,this.root,.014*u);
    p.cylinder(.020*u,.020*u,.028*u,-.022*u,bowY+.016*u,bowSec.z,m.port,this.root,[Math.PI/2,0,0],8);
    p.cylinder(.020*u,.020*u,.028*u,.022*u,bowY+.016*u,bowSec.z,m.green,this.root,[Math.PI/2,0,0],8);
       for(let i=0;i<2+(d.motif%3);i++){const side=i%2?-1:1;this.trinket(side*dw*.5,.06*u,lerp(-dd*.8,dd*.7,this.fitR.next()),u,g,this.fitR,null,true);}
    const be=new THREE.Group();this.root.add(be);this.attach(be,.965,.5,1,.012);p.torus(.055*u,.015*u,0,0,0,m.metal,be,null,TAU,6,12);
    this.helm={group:g,start:V(hx*.35,1.62*u,lz-.78*u),minX:-dw*.68,maxX:dw*.68,minZ:lz-1.4*u,maxZ:dd*.92,unit:u};
    this.equipment.add('Open center-console helm with T-top');
  }
}
