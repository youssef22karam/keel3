import * as THREE from 'three';
import {TAU, V, clamp, lerp} from '../util.js';
import {VesselBuilder, batchStatics} from '../vessel-builder.js';
import {HullSculptor} from '../hull-sculptor.js';
import {paintDeck, paintHull} from '../paint.js';
import {collectFitPoints, visibleBounds} from '../fit.js';
Object.assign(VesselBuilder.prototype,{
  su(){const L=this.dna.L;return L<=140?clamp(L/38,.6,2.4):2.4*Math.pow(L/140,.7);},
  // Finds a home for the house on the main deck. It narrows or slides the house until it fits and never gives up.
  solveArrangement(){
    const d=this.dna,h=this.hull;this.H=d.bridgeH;this.W=d.bridgeW;this.D=d.bridgeL;this.bridgeZ=0;this.houseFront=this.houseBack=0;this.houseW=0;this.houseL=0;
    if(d.tier===0)return;
    const len=d.houseL,walk=d.cabinStyle==='console'?0:d.sideDeck;
    const halfMin=zc=>{let w=Infinity;for(let k=0;k<=6;k++){const z=zc-len*.5+len*k/6;if(Math.abs(z)>d.L*.47)return 0;w=Math.min(w,h.measure(z).half);}return w;};
    let best=null;
    const want=d.houseWide||d.bridgeW;
    for(let k=0;k<=24&&!best;k++){const z=lerp(d.houseZ,d.houseZ*.15,k/24),avail=2*(halfMin(z)-walk);if(avail>=want*.62)best={z,w:Math.min(want,avail)};}
    if(!best)best={z:0,w:Math.max(d.B*.25,Math.min(want,2*halfMin(0)-walk))};
    const n=d.tiers;
    this.houseW=best.w;this.houseL=len;this.houseZ=best.z;this.houseFront=best.z+len*.5;this.houseBack=best.z-len*.5;
    this.W=n?Math.min(d.bridgeW,best.w*(1-.07*(n-1))*.94):best.w;this.D=n?Math.min(d.bridgeL,len*.82):d.bridgeL;
    this.bridgeZ=n?this.houseFront-(n-1)*d.tierStep*.5-this.D*.56:best.z;this.layoutFits=true;
  },
  // The main deck is a single flat floor. Only forward of the house may it step up to a raised foredeck.
  planDecks(){
    const d=this.dna,h=this.hull;if(d.tier===0||!d.wantFocsle||d.multi)return;
    const u=this.H/2.75,tHouse=(this.houseFront+.15*u)/d.L+.5,t=d.forward?tHouse:Math.max(tHouse+.06,d.focsleT);
    if(t>.5&&t<.86)h.setFocsle(t,d.tier===1?(d.cabinStyle==='console'?.4:.36*u):Infinity);
  },
  build(){
    const d=this.dna,h=this.hull,m=this.m;
    this.solveArrangement();this.planDecks();
    m.matHull.map=paintHull(m,d,h);m.matDeck.map=paintDeck(m,d);
    h.build(this.p,m,this.root);this.foams=[this.foamRing(h,this.root)];
    if(d.tier===0)this.skiff();
    else{if(d.multi)this.multihull();this.superstructure();this.propulsion();this.outfit();this.safety();this.deckHardware();}
    this.lifeAboard();
    this.parts=[{name:'Hull form',detail:`${d.L.toFixed(1)} m / ${d.hullLabel.toLowerCase()}`},{name:'Deck',detail:h.focsle?'one flat working deck, raised foredeck':'one continuous flat deck'},{name:'Livery',detail:d.livery.scheme+' scheme, painted in one pass'},{name:'Type',detail:d.type},...(d.tier>0?[{name:'Bridge fit-out',detail:d.finish+' / revision '+d.revision}]:[])];
    this.bowAudit={detachedBulbs:0};
    const moving=[];this.root.traverse(o=>{if(o.isGroup&&o.userData.live)moving.push(o);});for(const group of moving.reverse())batchStatics(group);batchStatics(this.root);
    this.root.scale.setScalar(d.scale);this.root.userData={engine:'KEEL 3.0',cost:d.cost,seed:d.seed,dna:d.id,name:d.name,finish:d.finish,revision:d.revision,conceptOnly:true};
    this.root.updateMatrixWorld(true);this.bounds=visibleBounds(this.root);this.fitPoints=collectFitPoints(this.root,this.bounds);this.drawDisplays(0);return this;
  },
 // A soft band of foam where the hull meets the sea: one small alpha-faded strip, shown only when afloat.
  foamRing(h,parent){ const N=36,pos=[],col=[],idx=[],k=1/this.dna.scale,y=.035*k,w=.34*k,q=t=>clamp(-h.bottomAt(t)/Math.max(1e-6,h.sheerAt(t)-h.bottomAt(t)),0,1); for(const side of[-1,1])for(let i=0;i<=N;i++){ const t=i/N,P=h.atY(t,0,side),n=h.nrm(t,q(t),side);let ox=n.x,oz=n.z;const l=Math.hypot(ox,oz);if(l>1e-6){ox/=l;oz/=l;}else{ox=side;oz=0;} const ww=w*(1+1.3*Math.pow(t,4)+.9*Math.pow(1-t,6)); pos.push(P.x-ox*w*.2,y,P.z-oz*w*.2,P.x+ox*ww,y,P.z+oz*ww);col.push(1,1,1,.72,1,1,1,0); } for(let s=0;s<2;s++)for(let i=0;i<N;i++){const a=s*(N+1)*2+i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);} if(h.hasTransom){ const A=h.atY(0,0,-1),B=h.atY(0,0,1),b=pos.length/3,len=w*4.5; pos.push(A.x,y,A.z+w*.2,B.x,y,B.z+w*.2,A.x*1.25-w,y,A.z-len,B.x*1.25+w,y,B.z-len);col.push(1,1,1,.6,1,1,1,.6,1,1,1,0,1,1,1,0);idx.push(b,b+1,b+2,b+1,b+3,b+2); } const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,4));geo.setIndex(idx); if(!this.foamMat){this.foamMat=new THREE.MeshBasicMaterial({name:'Waterline foam',color:'#ffffff',vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide});this.m.all.push(this.foamMat);} const mesh=new THREE.Mesh(geo,this.foamMat);mesh.name='Waterline foam';mesh.userData.live=true;mesh.renderOrder=1;parent.add(mesh);return mesh; }, railing(pts,hgt,parent=this.root,r=.022*this.su(),mat=this.m.rail){
    const p=this.p,P=pts.map(a=>Array.isArray(a)?V(...a):a),step=1.6*Math.max(1,this.su());
    for(let i=0;i<P.length;i++){
      const a=P[i];p.rod(a,V(a.x,a.y+hgt,a.z),r,mat,parent,5);
      if(i===P.length-1)break;
      const b=P[i+1],n=Math.max(1,Math.round(a.distanceTo(b)/step));
      for(const f of[1,.5])p.rod(V(a.x,a.y+hgt*f,a.z),V(b.x,b.y+hgt*f,b.z),r*.8,mat,parent,5);
      for(let k=1;k<n;k++){const c=a.clone().lerp(b,k/n);p.rod(c,V(c.x,c.y+hgt,c.z),r*.8,mat,parent,5);}
    }
  },
  superstructure(){
    const d=this.dna,h=this.hull,n=d.tiers;let y=h.mainDeckY;
    for(let i=0;i<n;i++){
      const w=this.houseW*(1-.07*i),front=this.houseFront-i*d.tierStep*.5,len=Math.max(this.D*1.14,this.houseL*(1-.22*i));
      this.houseTier(front-len*.5,y,w,len,d.tierH,i,i===n-1);y+=d.tierH;
    }
    // The wheelhouse stands directly on the deck beneath it: no plinth, no floating sole.
    this.bridgeFloor=y;
    const cabin=new THREE.Group();cabin.name='Finely fitted walk-in wheelhouse';cabin.position.set(0,y,this.bridgeZ);this.root.add(cabin);this.bridge=cabin;this.cabin(cabin);
    if(d.cabinStyle!=='console'){if(d.arch.hardtop)this.hardtop();if(d.arch.fly)this.flybridge();}
    this.mast();
    this.equipment.add(d.hullLabel.charAt(0)+d.hullLabel.slice(1).toLowerCase());
    this.equipment.add(d.cabinStyle==='console'?'Open center-console helm':d.cabinStyle==='pilothouse'?'Compact '+d.finish+' pilothouse':'Full walk-in '+d.finish+' wheelhouse');
    this.equipment.add('Live radar, chartplotter and echo sounder');
    if(n)this.equipment.add(n+'-tier deckhouse beneath the bridge');
  },
  houseTier(zc,y,w,len,ht,i,top){
    const d=this.dna,p=this.p,m=this.m,su=this.su(),g=new THREE.Group();g.position.set(0,y,zc);this.root.add(g);
    p.slab(p.footprint(w,len,.05),0,ht-.04*su,m.body,g,.02*su);
    p.slab(p.footprint(w+.2*su,len+.2*su,.05),ht-.06*su,.06*su,m.deck,g,0);
    if(d.houseBand)p.slab(p.footprint(w+.07*su,len+.07*su,.05),.04*su,.1*su,m.accent,g,0);
    const wy=ht*.62,wh=Math.min(.7*su,ht*.3),nS=Math.max(2,Math.floor(len*.8/(1.7*su))),nF=Math.max(2,Math.floor(w*.8/(1.5*su))),ww=Math.min(.9*su,len*.8/nS*.62),off=.045*su;
    for(const s of[-1,1]){
      if(d.windowShape==='strip')p.box(.03*su,wh*.8,len*.74,s*(w*.5+off),wy,0,m.pane,g);
      else for(let k=0;k<nS;k++){
        const z=lerp(-len*.36,len*.36,k/(nS-1));
        if(d.windowShape==='round')p.cylinder(wh*.42,wh*.42,.03*su,s*(w*.5+off),wy,z,m.pane,g,[0,0,Math.PI/2],12);
        else p.box(.03*su,wh,ww,s*(w*.5+off),wy,z,m.pane,g);
      }
    }
    if(!(i===0&&this.hull.focsle&&d.forward))for(let k=0;k<nF;k++)p.box(Math.min(.8*su,w*.7/nF*.66),wh,.03*su,lerp(-w*.34,w*.34,k/(nF-1)),wy,len*.5+off,m.pane,g);
    // Aft door and a ladder to the deck above.
    const dh=Math.min(1.9*su,ht*.82);p.box(.75*su,dh,.04*su,-w*.22,dh*.5+.03,-len*.5-off,m.dark,g);p.cylinder(.13*su,.13*su,.02*su,-w*.22,dh*.72,-len*.5-off-.02*su,m.pane,g,[Math.PI/2,0,0],10);
    const lx=w*.26,lz=-len*.5-.09*su,rungs=Math.min(10,Math.floor(ht/(.32*su)));
    for(const e of[-1,1])p.rod([lx+e*.2*su,.02,lz],[lx+e*.2*su,ht+.9*su,lz],.02*su,m.rail,g,5);
    for(let k=1;k<=rungs;k++)p.rod([lx-.2*su,k*ht/rungs,lz],[lx+.2*su,k*ht/rungs,lz],.014*su,m.rail,g,4);
    const hw=w*.5+.06*su,hl=len*.5+.06*su,rh=Math.max(.95,su*.9),zb=top?len*.5-this.D*1.1:hl;
    if(top&&w-this.W<2.2*su){if(zb>-hl+.6*su)this.railing([[-hw,ht,zb],[-hw,ht,-hl],[hw,ht,-hl],[hw,ht,zb]],rh,g);}
    else this.railing([[-hw,ht,hl],[-hw,ht,-hl],[hw,ht,-hl],[hw,ht,hl],[-hw,ht,hl]],rh,g);
    if(top){
      this.tierTop={y:y+ht,back:zc-len*.5,z0:zc+zb,w};
      // A proper funnel on the boat deck whenever there is room for one.
      const room=zb+hl,fr=d.stream('funnel');
      if(d.funnel!=='none'&&room>2.2*su){
        const fz=zc+lerp(-hl,zb,.55),fy=y+ht,R=Math.min(.75*su*(d.tier>=3?1.5:1),w*.2),fh=R*fr.range(2.6,3.8),stack=(x,rr)=>{
          if(d.funnel==='block'){p.round(rr*1.7,fh,rr*2.4,x,fy+fh*.5,fz,m.body,this.root,rr*.3,[-.1,0,0]);p.box(rr*1.74,fh*.2,rr*2.44,x,fy+fh*.66,fz-fh*.02,m.accent,this.root,[-.1,0,0]);p.box(rr*1.72,fh*.1,rr*2.42,x,fy+fh*.97,fz-fh*.05,m.rubber,this.root,[-.1,0,0]);}
          else{p.cylinder(rr*.82,rr,fh,x,fy+fh*.5,fz,m.body,this.root,[-.1,0,0],12);p.cylinder(rr*.88,rr*.92,fh*.2,x,fy+fh*.68,fz-fh*.02,m.accent,this.root,[-.1,0,0],12);p.cylinder(rr*.84,rr*.84,fh*.1,x,fy+fh*.97,fz-fh*.05,m.rubber,this.root,[-.1,0,0],12);}
        };
        if(d.funnel==='twin')for(const s of[-1,1])stack(s*w*.3,R*.6);else stack(0,R);
        this.hasFunnel=true;this.equipment.add(d.funnel==='twin'?'Twin raked funnels':'Raked funnel with house colours');
      }
    }
  },
  hardtop(){
    const d=this.dna,p=this.p,m=this.m,u=this.unit,W=this.W,D=this.D,H=this.H,room=(this.bridgeZ-D*.5)-(-d.L*.5+d.L*.07),ext=Math.min(D*d.stream('hardtop').range(.6,1.2),room-.5);
    if(ext<.5)return;
    p.slab(p.footprint(W*1.02,ext,.04).map(a=>[a[0],a[1]-D*.5-ext*.5]),H-.02*u,.09*u,m.body,this.roof,.02*u);
    for(const s of[-1,1])p.rod([s*W*.46,0,-D*.5-ext*.92],[s*W*.46,H,-D*.5-ext*.92],.03*u,m.body,this.bridge,6);
    this.equipment.add('Open-backed hardtop over the cockpit');
  },
  flybridge(){
    const d=this.dna,p=this.p,m=this.m,u=this.unit,W=this.W,D=this.D,g=this.roof,y=this.roofMount.y,fw=W*.78,fl=D*.62,z0=-D*.02,rail=m.rail;
    for(const s of[-1,1])p.box(.05*u,.42*u,fl,s*fw*.5,y+.21*u,z0,m.body,g);
    p.box(fw,.5*u,.05*u,0,y+.25*u,z0+fl*.5,m.body,g);p.box(fw*.7,.5*u,.3*u,0,y+.3*u,z0+fl*.5-.2*u,m.console,g);
    p.box(fw*.9,.3*u,.02*u,0,y+.68*u,z0+fl*.5+.03*u,m.pane,g,[-.35,0,0]);
    p.round(fw*.5,.12*u,.4*u,0,y+.45*u,z0-fl*.1,m.leather,g,.04*u);p.round(fw*.5,.4*u,.1*u,0,y+.68*u,z0-fl*.1-.2*u,m.leather,g,.04*u);
    this.railing([[-fw*.5,y,z0-fl*.5],[fw*.5,y,z0-fl*.5]],.75*u,g,.016*u);
    for(const e of[-1,1])p.rod([W*.3+e*.17*u,0,-D*.5-.3*u],[W*.3+e*.17*u,y+.2*u,-D*.5-.03*u],.018*u,rail,this.bridge,5);
    for(let k=1;k<7;k++)p.rod([W*.3-.17*u,y*k/7,-D*.5-.3*u+.27*u*k/7],[W*.3+.17*u,y*k/7,-D*.5-.3*u+.27*u*k/7],.012*u,rail,this.bridge,4);
    let top=y+1.95*u;
    if(d.progress>.5){
      const th=1.9*u,tw=fw*.5,py=y+.42*u+th;
      for(const sx of[-1,1])for(const sz of[-1,1])p.rod([sx*fw*.5,y+.42*u,z0+sz*fl*.42],[sx*tw*.5,py,z0+sz*fl*.2],.024*u,rail,g,5);
      p.box(tw*1.15,.045*u,fl*.5,0,py,z0,m.body,g);this.railing([[-tw*.55,py,z0+fl*.24],[-tw*.55,py,z0-fl*.24],[tw*.55,py,z0-fl*.24],[tw*.55,py,z0+fl*.24]],.7*u,g,.014*u);
      for(const sx of[-1,1])for(const sz of[-1,1])p.rod([sx*tw*.5,py,z0+sz*fl*.22],[sx*tw*.5,py+1.75*u,z0+sz*fl*.22],.016*u,rail,g,5);
      p.box(tw*1.25,.035*u,fl*.58,0,py+1.75*u,z0,m.awning,g);top=py+1.78*u;this.equipment.add('Flybridge helm and tuna tower');
    }else{
      for(const sx of[-1,1])for(const sz of[-1,1])p.rod([sx*fw*.48,y+.42*u,z0+sz*fl*.44],[sx*fw*.48,y+1.9*u,z0+sz*fl*.44],.018*u,rail,g,5);
      p.box(fw*1.08,.035*u,fl*1.05,0,y+1.92*u,z0,m.awning,g);this.equipment.add('Flybridge helm under a canvas bimini');
    }
    this.roofMount={...this.roofMount,y:top};
  },
  propulsion(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull;
    if(d.power==='outboard'&&h.hasTransom){this.outboard();return;}
    const R=Math.min(d.B*.085,d.D*.34),n=d.screws,tp=.07,zp=(tp-.5)*d.L,hubY=h.bottomAt(tp)-R*1.15;
    const rudder=(x,z)=>{
      const shape=new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(R*.6,-R*.1),new THREE.Vector2(R*.74,-R*1.5),new THREE.Vector2(-R*.35,-R*1.5),new THREE.Vector2(-R*.3,-R*.3)]);
      const mesh=p.mesh(new THREE.ExtrudeGeometry(shape,{depth:R*.06,bevelEnabled:true,bevelSize:R*.025,bevelThickness:R*.025,bevelSegments:1,steps:1}),m.bottom,[x,hubY+R*.75,z],[0,Math.PI/2,0]);
      mesh.name='Faired rudder';p.rod([x,hubY+R*.9,z+R*.03],[x,h.bottomAt(.03)+.02,z+R*.03],R*.045,m.metal);
    };
    if(n===1){
      // A proper keel and skeg whenever the run rises enough to need one.
      if(h.bottomAt(.1)+d.D>d.D*.16){
        const base=Math.min(-d.D,hubY-R*1.05),pts=[];
        for(let i=0;i<=10;i++){const t=lerp(.1,.56,i/10);pts.push(new THREE.Vector2((t-.5)*d.L,h.bottomAt(t)+.03));}
        pts.push(new THREE.Vector2(.04*d.L,base),new THREE.Vector2(-.37*d.L,base));
        const th=Math.max(.05,d.B*.03),geo=new THREE.ExtrudeGeometry(new THREE.Shape(pts),{depth:th,bevelEnabled:false,steps:1});
        geo.rotateY(-Math.PI/2);geo.translate(th*.5,0,0);p.mesh(geo,m.bottom).name='Keel and skeg';
      }
      p.rod([0,hubY,zp],[0,hubY,zp+R*2.4],R*.08,m.chrome);
      const prop=new THREE.Group();prop.position.set(0,hubY,zp);this.root.add(prop);this.propeller(prop,R,1);rudder(0,zp-R*.55);
      this.equipment.add('Single bronze screw behind a full keel');
    }else{
      for(const side of[-1,1]){
        const x=side*h.B*.19;
        p.rod([x,h.bottomAt(.16)+.05,(.16-.5)*d.L],[x,hubY,zp],R*.075,m.chrome);p.rod([x,h.bottomAt(tp)+.05,zp+R*.4],[x,hubY,zp+.06],R*.075,m.dark);
        const prop=new THREE.Group();prop.position.set(x,hubY,zp);this.root.add(prop);this.propeller(prop,R,side);rudder(x,zp-R*.55);
      }
      this.equipment.add('Twin bronze screws and faired rudders');
    }
  },
  outboard(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull,u=clamp(d.L/13,.6,1.4),n=d.tier===0?1:d.cost>80000?2:1,top=h.point(0,1,1),y=top.y+h.capH,z=top.z-.36*u;
    const cowl=d.stream('outboard').pick([m.dark,m.rubber,m.ivory,m.steel]);
    for(let i=0;i<n;i++){
      const x=n===1?0:(i-.5)*Math.min(h.transomHalf*1.1,1.15*u);
      p.round(.49*u,.68*u,.68*u,x,y+.10*u,z,cowl,this.root,.12*u);p.round(.50*u,.09*u,.54*u,x,y+.23*u,z-.03*u,m.accent,this.root,.03*u);
      p.round(.11*u,.95*u,.18*u,x,y-.61*u,z+.04*u,m.dark,this.root,.03*u);p.cylinder(.08*u,.1*u,.33*u,x,y-1.07*u,z,m.dark,this.root,[Math.PI/2,0,0],10);
      const g=new THREE.Group();g.position.set(x,y-1.07*u,z-.19*u);this.root.add(g);this.propeller(g,.17*u);
      p.round(.28*u,.20*u,.43*u,x,y-.10*u,z+.40*u,m.metal,this.root,.025*u);
    }
    this.equipment.add(n===2?'Twin commercial outboards':'Single outboard engine');
  },
  multihull(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull;
    for(const s of[-1,1]){
      const g=new THREE.Group();g.position.set(s*d.B*.395,0,-d.L*.015);this.root.add(g);
      const ama=new HullSculptor(d,{L:d.L*.85,B:d.B*.19,D:d.D*.76,F:d.F*.66,bowRise:d.F*.3,sternRise:0,sternWidth:.65,sheerType:'flat',focsle:0,deckDrop:.05,sectionCount:30,yMin:h.yMin,yMax:h.yMax});
      ama.build(p,m,g,h);this.hulls.push(ama);this.foams.push(this.foamRing(ama,g));
    }
    const y=h.mainDeckY-Math.max(.25,d.L*.002),plan=[[-d.B*.43,-d.L*.22],[-d.B*.18,-d.L*.30],[d.B*.18,-d.L*.30],[d.B*.43,-d.L*.22],[d.B*.43,d.L*.18],[d.B*.18,d.L*.29],[-d.B*.18,d.L*.29],[-d.B*.43,d.L*.18]];
    p.slab(plan,y-d.F*.14,d.F*.14,m.dark);this.equipment.add('Three wave-piercing hulls under one wing deck');
  },
  // Open boats: thwarts, bent frames, oars and sometimes a working sail.
  skiff(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull,r=d.stream('skiff'),sole=h.mainDeckY,T=z=>clamp(z/d.L+.5,0,1),half=(z,y)=>h.innerHalf(T(z),y),fit=(z,y,l)=>2*Math.max(0,Math.min(half(z,y),half(z-l*.5,y),half(z+l*.5,y),half(z,y-.03))-.004);
    const nf=r.int(6,10);
    for(let i=0;i<nf;i++){
      const t=lerp(.12,.88,i/(nf-1)),s=h.section(t);
      for(const side of[-1,1]){const pts=[];for(let k=0;k<=4;k++){const y=lerp(s.sheer,Math.max(s.deck,s.bottom+h.th*2),k/4);pts.push([side*Math.max(0,h.innerHalf(t,y)-.004),y,s.z]);}p.pipe(pts,.011,m.innerWood,this.root,false,6,4);}
    }
    const count=d.L>5?3:2,benches=[];
    for(let i=0;i<count;i++){
      const z=lerp(-d.L*.24,d.L*.2,count===1?.5:i/(count-1)),ty=h.measure(z).sheer-d.F*.32,w=fit(z,ty,d.L*.06);
      p.box(w,.035,d.L*.06,0,ty,z,m.wood);p.box(.045,Math.max(.02,ty-sole),.05,0,(ty+sole)*.5,z,m.innerWood);benches.push({z,ty});
    }
    {const z=-d.L*.415,ty=h.measure(z).sheer-d.F*.32,w=fit(z,ty,d.L*.085);if(w>.2)p.box(w,.03,d.L*.085,0,ty,z,m.wood);}
    {const z=d.L*.39,ty=h.measure(z).sheer-d.F*.2,w=fit(z,ty,d.L*.07);if(w>.15)p.box(w,.03,d.L*.07,0,ty,z,m.wood);}
    const oz=d.L*.06,grip=clamp(d.B*.34,.35,.6),outboard=clamp(d.L*.38,1.18,2.08),bladeLength=clamp(outboard*.26,.3,.48),bladeWidth=clamp(d.B*.15,.15,.28);
    const blade=(side,parent)=>{p.slab([[0,-bladeWidth*.22],[side*bladeLength*.22,-bladeWidth*.40],[side*bladeLength*.75,-bladeWidth*.48],[side*bladeLength,-bladeWidth*.20],[side*bladeLength,bladeWidth*.20],[side*bladeLength*.75,bladeWidth*.48],[side*bladeLength*.22,bladeWidth*.40],[0,bladeWidth*.22]],-.011,.022,m.wood,parent,.004);};
    if(d.sail){
      // Lug or sprit rig; the oars are shipped along the thwarts.
      const S=d.sail,mz=(S.mastT-.5)*d.L,top=sole+S.h,canvas=new THREE.Group();canvas.name='Working sail';this.root.add(canvas);
      p.cylinder(.028,.05,S.h,0,sole+S.h*.5,mz,m.wood,this.root,null,8);p.box(fit(mz,benches.at(-1).ty+.02,.12),.04,.12,0,benches.at(-1).ty+.02,mz,m.wood);
      const lug=S.kind==='lug',tack=V(0,sole+S.h*.2,mz+(lug?d.L*.07:0)),clew=V(0,sole+S.h*.24,mz-d.L*.5),head=lug?V(0,top*.98,mz+d.L*.06):V(0,sole+S.h*.82,mz),peak=V(0,sole+S.h*(lug?1.06:1.08),mz-d.L*(lug?.3:.38));
      const N=6,pos=[],ids=[],belly=d.B*.18;
      for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const a=i/N,b=j/N,lo=tack.clone().lerp(clew,a),hi=head.clone().lerp(peak,a),q=lo.lerp(hi,b);q.x=belly*Math.sin(Math.PI*a)*Math.sin(Math.PI*b*.9+.15);pos.push(q.x,q.y,q.z);}
      for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=a+N+1;ids.push(a,b,a+1,a+1,b,b+1);}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(ids);geo.computeVertexNormals();p.mesh(geo,m.sail,[0,0,0],null,canvas);
      if(lug)p.rod(head,peak,.022,m.wood);else p.rod(V(0,sole+S.h*.22,mz),peak,.02,m.wood);
      p.rod(clew,V(0,h.measure(-d.L*.44).sheer,-d.L*.44),.005,m.rope,this.root,4);p.rod(V(0,top,mz),V(0,h.sheerAt(1)+.02,d.L*.49),.004,m.rope,this.root,4);
      for(const side of[-1,1])p.rod([side*half(0,benches[0].ty)*.5,benches[0].ty+.05,-d.L*.3],[side*half(0,benches[0].ty)*.5,benches[0].ty+.05,-d.L*.3+outboard+grip],.021,m.wood,this.root,6);
      this.equipment.add((lug?'Dipping lug':'Spritsail')+' rig on an unstayed mast');
    }else{
      const strokePhase=r.range(0,1);
      for(const side of[-1,1]){
        const s=h.measure(oz),lockX=side*(s.width-h.th*.5),lockY=s.sheer+h.capH+.075;
        const lock=new THREE.Group();lock.position.set(lockX,s.sheer+h.capH+.01,oz);this.root.add(lock);
        p.cylinder(.05,.05,.022,0,0,0,m.bronze,lock,null,10);for(const dz of[-.042,.042])p.rod([0,.015,dz],[0,.068,dz],.010,m.bronze,lock,6);
        const pivot=this.liveGroup('Rowing oar',this.root,[lockX,lockY,oz]);pivot.rotation.y=-side*.28;pivot.rotation.z=side*.06;
        p.rod([-side*grip,0,0],[side*(outboard-bladeLength*.6),0,0],.021,m.wood,pivot,8);p.rod([-side*grip,0,0],[-side*grip*.52,0,0],.024,m.innerWood,pivot,8);
        const bl=this.liveGroup('Feathering oar blade',pivot,[side*(outboard-bladeLength),0,0]);blade(side,bl);
        const dip=Math.asin(clamp((s.sheer+.06)/(outboard-bladeLength*.5),.10,.55));
        this.animators.push({kind:'oar',object:pivot,blade:bl,side,dip,phase:strokePhase});
      }
      this.equipment.add('Hand-carved feathering oars');
    }
    // A little working clutter on the sole.
    const cz=d.L*.28,ch=half(cz,sole+.05);if(ch>.25)this.ropeCoil(ch*.3,sole+.01,cz,Math.min(.2,ch*.5));
    const bz=-d.L*.1,bh=half(bz,sole+.1);
    if(bh>.3){const k=r.int(0,2),x=-bh*.45;if(k===0){p.cylinder(.13,.11,.24,x,sole+.12,bz,r.pick([m.orange,m.accent,m.rubber]),this.root,null,10);}else if(k===1){p.round(.3,.2,.36,x,sole+.1,bz,m.innerWood,this.root,.02);p.sphere(.09,.09,.09,x,sole+.28,bz,r.pick(m.floats),this.root);}else{p.sphere(bh*.5,.09,.3,x*.6,sole+.07,bz,m.net,this.root);for(let i=0;i<5;i++)p.sphere(.045,.045,.045,x*.6+Math.cos(i*1.3)*bh*.35,sole+.14,bz+Math.sin(i*1.3)*.22,m.floats[1],this.root);}}
    if(d.cost>4200&&h.hasTransom&&!d.sail){this.outboard();}
    this.equipment.add(d.material);this.equipment.add('Steam-bent frames and timber thwarts');this.equipment.add('Handline and mooring rope');
    const b0=benches[0],eye=V(0,b0.ty+.72,b0.z);
    this.helm={group:this.root,start:eye,minX:-d.B*.2,maxX:d.B*.2,minZ:-d.L*.3,maxZ:d.L*.22,unit:1,open:true};
    this.tourViews=[{name:'Cockpit',group:this.root,eye:eye.clone()}];
  },
  safety(){
    const d=this.dna,p=this.p,m=this.m,u=Math.max(.9,this.su());
    if(d.cabinStyle!=='console')for(const s of[-1,1]){
      const g=new THREE.Group();g.position.set(s*(this.W*.5+.07*this.unit),this.bridgeFloor+.62*this.unit,this.bridgeZ-this.D*.24);g.rotation.y=s*Math.PI/2;this.root.add(g);
      p.torus(.255*u,.065*u,0,0,0,m.orange,g,null,TAU,6,14);for(let k=0;k<4;k++)p.torus(.255*u,.068*u,0,0,0,m.rail,g,[0,0,k*Math.PI/2-.13],.26,4,4);
    }
    if(d.tier>=2&&this.tierTop){
      const T=this.tierTop;
      for(const s of[-1,1]){const x=s*T.w*.36,z=T.back+.9*u,y=T.y+.34*u;if(T.z0-T.back<1.6*u)break;p.mesh(new THREE.CapsuleGeometry(.25*u,.67*u,2,10),m.rail,[x,y,z],[Math.PI/2,0,0]);for(const e of[-1,1])p.box(.58*u,.06*u,.12*u,x,y-.27*u,z+e*.22*u,m.metal,this.root);}
      this.equipment.add('Life rings and canister life rafts');
    }else if(d.gear.has('raft')&&d.cabinStyle!=='console'){
      const z=this.houseFront+.55*u,s=this.hull.measure(z);
      if(s.half>.5*u){const y=s.deck+.3*u;p.mesh(new THREE.CapsuleGeometry(.2*u,.5*u,2,10),m.rail,[0,y,z],[0,0,Math.PI/2]);for(const e of[-1,1])p.box(.1*u,.08*u,.44*u,e*.2*u,y-.2*u,z,m.metal,this.root);this.equipment.add('Canister life raft on the foredeck');}
    }
  },
  deckHardware(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull,r=d.stream('hardware'),u=clamp(d.L/38,.5,2.2),n=r.int(2,4);
    for(const side of[-1,1])for(let i=0;i<n;i++){
      const t=i%2===0?r.range(.66,.9):r.range(.05,.3),P=h.railPoint(t,side,h.th*.5),cw=r.range(.16,.3)*u;
      p.box(.05*u,.03*u,cw,P.x,P.y+.045*u,P.z,m.metal,this.root);for(const e of[-1,1])p.box(.04*u,.05*u,.04*u,P.x,P.y+.02*u,P.z+e*cw*.3,m.metal,this.root);
    }
    if(d.tier>=2)for(const t of[.08,.9])for(const side of[-1,1]){const s=h.section(t),x=side*s.half*.72;if(s.half<.8*u)continue;p.box(.46*u,.07*u,.26*u,x,s.deck+.04*u,s.z,m.dark,this.root);for(const dx of[-.13,.13]){p.cylinder(.05*u,.06*u,.25*u,x+dx*u,s.deck+.2*u,s.z,m.metal,this.root,null,8);p.cylinder(.075*u,.075*u,.04*u,x+dx*u,s.deck+.33*u,s.z,m.chrome,this.root,null,8);}}
    const stem=h.railPoint(.995,1,1e3);p.round(.16*u,.05*u,.22*u,0,stem.y+.02*u,stem.z-.1*u,m.metal,this.root,.015*u);
    const zw=d.L*.345,sw=h.measure(zw);if(sw.half>.62*u&&d.cabinStyle!=='console')this.windlass(0,sw.deck,zw,u);
    this.equipment.add('Mooring cleats, bow fairlead and anchor gear');
  },
  lifeAboard(){
    const d=this.dna,p=this.p,m=this.m,r=this.r,h=this.hull;if(d.tier===0||d.tier>=3)return;
    const u=clamp(d.L/38,.6,2.2),items=2+(d.motif%4)+(d.tier>=2?2:0),lr=d.stream('life-aboard');
    for(let i=0;i<items;i++){
      const t=.14+((d.hash+i*97)%80)/100*.66,s=h.section(t),side=((d.ornament+i)%2)?-1:1,x=side*s.half*r.range(.3,.72),z=s.z,y=s.deck+.01,pickTrinket=lr.next()>.45;
      if(s.half<.5*u||(z>this.houseBack-.4*u&&z<this.houseFront+.4*u)||this.occupied.some(o=>z>o[0]-.3&&z<o[1]+.3))continue;
      if(pickTrinket){this.trinket(x,y,z,u,this.root,lr);continue;}
      const kind=(d.motif+i+d.layoutBit)%6;
      if(kind===0){p.round(.28*u,.22*u,.36*u,x,y+.11*u,z,m.crate,this.root,.04*u);p.round(.26*u,.04*u,.34*u,x,y+.23*u,z,m.dark,this.root,.02*u);}
      else if(kind===1){p.cylinder(.11*u,.13*u,.22*u,x,y+.11*u,z,r.pick([m.orange,m.accent,m.rubber]),this.root,null,10);}
      else if(kind===2){p.round(.34*u,.18*u,.22*u,x,y+.09*u,z,m.dark,this.root,.03*u);p.round(.32*u,.04*u,.20*u,x,y+.19*u,z,m.accent,this.root,.02*u);}
      else if(kind===3){p.cylinder(.09*u,.08*u,.28*u,x,y+.14*u,z,m.metal,this.root,null,10);}
      else if(kind===4)this.ropeCoil(x,y,z,.16*u);
      else{p.sphere(.14*u,.16*u,.14*u,x,y+.15*u,z,r.pick(m.floats),this.root);}
    }
  }
});
