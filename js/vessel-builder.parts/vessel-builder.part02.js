      }
      p.rod(tip,[side*reach*.25,.9*u,-Ls*.20],.004*u,rmRope,n,5);
      p.sphere(.035*u,.05*u,.035*u,side*reach*.25,.9*u,-Ls*.20,rmOrange,n);
      this.outriggerAudit.push({length:reach,mount:b,tip});
    }
    const count=Math.max(holders,G.rods),span=d.L*(d.tier>1?.20:.30);
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const zz=-d.L*.36+i*span/Math.max(1,count-1);if(Math.abs(zz)>d.L*.42)continue;
      const s=this.hull.measure(zz),b=[side*s.width*.93,s.sheer+.02,zz];
      p.cylinder(.03,.034,.24,b[0],b[1]+.08,b[2],rmMetal,g,[-.35,0,side*.25],8);
      const n=node(b),rodLen=lerp(1.9,2.8,(i%3)/2)*Math.min(1.2,u),tip=[side*rodLen*.42,rodLen*.82,-rodLen*.38];
      p.rod([0,0,0],[side*.05,.3,-.12],.02,rmRubber,n,6);
      p.cylinder(.045,.045,.07,side*.05,.24,-.11,rmMetal,n,[0,0,Math.PI/2],8);
      p.rod([side*.05,.3,-.12],tip,.011,rmDark,n,6);
      for(let k=1;k<=2;k++){const t=k/3;p.torus(.014,.004,lerp(side*.05,tip[0],t),lerp(.3,tip[1],t),lerp(-.12,tip[2],t),rmMetal,n,null,TAU,4,6);}
      const water=[tip[0]+side*(1.2+i*.3),-b[1]+.05,tip[2]-1.5];
      p.pipe([tip,[lerp(tip[0],water[0],.5),lerp(tip[1],water[1],.62),lerp(tip[2],water[2],.5)],water],.0035,rmRope,n,false,6,4);
      this.rodAudit.push({length:rodLen,mount:b});
    }
    this.equipment.add(d.tier===1?'Paired outriggers and rod holders':'Fishing rod rig and outriggers');
  }
  multihull(){const d=this.dna,p=this.p,m=this.m;for(const s of [-1,1]){const g=new THREE.Group();g.position.set(s*d.B*.395,0,-d.L*.015);this.root.add(g);const h=new HullSculptor(d,{L:d.L*.85,B:d.B*.19,D:d.D*.76,F:d.F*.66,bowRise:d.F*.30,sternWidth:.65,fullness:1.1,sectionCount:36});h.build(p,m,g);this.hulls.push(h);p.pipe(h.perimeter(1,.03),Math.max(.055,d.L*.0003),m.dark,g,true,36,4);}const plan=[[-d.B*.43,-d.L*.22],[-d.B*.18,-d.L*.30],[d.B*.18,-d.L*.30],[d.B*.43,-d.L*.22],[d.B*.43,d.L*.18],[d.B*.18,d.L*.29],[-d.B*.18,d.L*.29],[-d.B*.43,d.L*.18]];p.slab(plan,d.F*.77,d.F*.12,m.dark);this.equipment.add('Three continuous wave-piercing hulls');}
  skiff(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull;
    const insideHalf=(z,y,pad=0)=>{
      const s=h.measure(z),q=clamp((y-s.bottom)/(s.sheer-s.bottom),.02,.98);
      const th=Math.acos(1-Math.pow(q,1/h.bilge));
      return Math.max(.05,Math.sin(th)*s.width*(1-h.flare*(1-q))-pad);
    };
    h.shell(p,m.innerWood,this.root,.045);
    const floorY=d.F*.05,floor=[];
    for(let i=0;i<=12;i++){const z=lerp(-d.L*.40,d.L*.41,i/12);floor.push([-insideHalf(z,floorY,.03),z]);}
    for(let i=12;i>=0;i--){const z=lerp(-d.L*.40,d.L*.41,i/12);floor.push([insideHalf(z,floorY,.03),z]);}
    p.slab(floor,floorY,.055,m.wood);
    const sampled=h.sections.filter((_,i)=>i%3===0);
    for(const side of [-1,1]){
      for(let j=1;j<=6;j++){
        const theta=side*(.44+j*.155),line=sampled.map(s=>h.pointSection(s,theta,-.006));
        p.pipe(line,.006,m.innerWood,this.root,false,12,4);
      }
      p.pipe(sampled.map(s=>[side*s.width,s.sheer+.018,s.z]),.035,m.hull,this.root,false,24,5);
    }
    const count=d.L>5?3:2;
    for(let i=0;i<count;i++){
      const z=lerp(-d.L*.25,d.L*.22,count===1?.5:i/(count-1));
      const ty=d.F*.70,half=insideHalf(z,ty,.04),w=half*1.92;
      p.box(w,.075,d.L*.065,0,ty,z,m.wood);
      const sy=d.F*.26;
      for(const side of [-1,1]){const sx=side*w*.40;if(Math.abs(sx)<insideHalf(z,sy,.02)*.96)p.box(.05,ty-sy+.05,.07,sx,(sy+ty)*.5,z,m.innerWood);}
    }
    for(let i=0;i<8;i++){
      const z=lerp(-d.L*.35,d.L*.34,i/7),s=h.measure(z),points=[];
      for(let j=0;j<=10;j++){
        const a=-1.4+2.8*j/10,q=Math.pow(1-Math.cos(a),d.bilge),y=lerp(s.bottom+.06,s.sheer-.03,q);
        points.push([Math.sin(a)*insideHalf(z,y,.02),y,z]);
      }
      p.pipe(points,.022,m.innerWood,this.root,false,10,4);
    }
    const rowing=d.stream('rowing'),strokePhase=rowing.range(0,1);
    for(const side of [-1,1]){
      const oz=d.L*.06,s=h.measure(oz),lockX=side*s.width,lockY=s.sheer+.09;
      const lock=new THREE.Group();lock.position.set(lockX,s.sheer+.015,oz);this.root.add(lock);
      p.cylinder(.055,.055,.022,0,0,0,m.bronze,lock,null,10);
      for(const dz of [-.042,.042])p.rod([0,.015,dz],[0,.068,dz],.010,m.bronze,lock,6);
      p.torus(.044,.010,0,.066,0,m.bronze,lock,[Math.PI/2,0,0],TAU,6,12);
      const grip=clamp(d.B*.34,.35,.60),outboard=clamp(d.L*.38,1.18,2.08);
      const bladeLength=clamp(outboard*.26,.30,.48),bladeWidth=clamp(d.B*.15,.15,.28);
      const pivot=this.liveGroup('Rowing oar',this.root,[lockX,lockY,oz]);
      pivot.rotation.y=-side*.28;pivot.rotation.z=side*.06;
      p.rod([-side*grip,0,0],[side*(outboard-bladeLength*.6),0,0],.021,m.wood,pivot,8);
      p.rod([-side*grip,0,0],[-side*grip*.52,0,0],.024,m.innerWood,pivot,8);
      p.cylinder(.024,.024,.04,0,0,0,{material:m.matWood,color:m.bronze.color},pivot,[0,0,Math.PI/2],8);
      const blade=this.liveGroup('Feathering oar blade',pivot,[side*(outboard-bladeLength),0,0]);
      p.slab([[0,-bladeWidth*.22],[side*bladeLength*.22,-bladeWidth*.40],[side*bladeLength*.75,-bladeWidth*.48],[side*bladeLength,-bladeWidth*.20],[side*bladeLength,bladeWidth*.20],[side*bladeLength*.75,bladeWidth*.48],[side*bladeLength*.22,bladeWidth*.40],[0,bladeWidth*.22]],-.011,.022,m.wood,blade,.004);
      p.rod([0,.014,0],[side*bladeLength*.70,.014,0],.005,m.innerWood,blade,6);
      const dip=Math.asin(clamp((s.sheer+.06)/(outboard-bladeLength*.5),.10,.55));
      this.animators.push({kind:'oar',object:pivot,blade,side,dip,phase:strokePhase});
    }
    this.ropeCoil(insideHalf(d.L*.26,floorY+.07,.16)*.55,floorY+.05,d.L*.26,d.B*.13);
    p.cylinder(.075,.075,.11,-insideHalf(-d.L*.24,d.F*.78,.07),d.F*.78,-d.L*.24,m.rope,this.root,null,10);
    const crateZ=-d.L*.20,crateY=floorY+.055+.12,crateDepth=Math.min(.34,d.L*.085);
    let crateHalf=.5;
    for(const dz of[-crateDepth*.5,0,crateDepth*.5])for(const cy of[crateY-.12,crateY+.12])crateHalf=Math.min(crateHalf,insideHalf(crateZ+dz,cy,.035));
    const crateWidth=clamp(crateHalf*1.8,.10,.30);
    p.round(crateWidth,.24,crateDepth,0,crateY,crateZ,m.innerWood,this.root,.018);
    for(const x of[-1,1])p.round(.022,.018,crateDepth*.86,x*crateWidth*.34,crateY+.126,crateZ,m.dark,this.root,.006);
    if(d.cost>4200){this.outboard();this.equipment.add('Single tiller outboard');}else this.equipment.add('Hand-carved rowing oars');
    this.equipment.add('Clinker planking and bent frames');this.equipment.add('Timber rowing benches');this.equipment.add('Handline and mooring rope');
    this.helm={group:this.root,start:V(0,d.F*.65+1.02,-d.L*.19),minX:-d.B*.22,maxX:d.B*.22,minZ:-d.L*.30,maxZ:d.L*.20,unit:1,open:true};
    this.tourViews=[{name:'Cockpit',group:this.root,eye:this.helm.start.clone(),minX:this.helm.minX,maxX:this.helm.maxX,minZ:this.helm.minZ,maxZ:this.helm.maxZ,fixedY:null,unit:1,title:'THE OPEN COCKPIT',hint:'Drag to look. WASD to step along the planks.'}];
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
    const dw=Math.min(W,h.measure(z).width*.92),dd=D;
    p.slab(p.footprint(dw*1.55,dd*2.1,.10),-.02,.05,m.deck,g,.012);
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
    const bowSec=this.hull.section(.96),bowY=this.hull.deckHeight(bowSec.z,0)+.012*u;
    p.round(.09*u,.028*u,.11*u,0,bowY,bowSec.z,m.chrome,this.root,.014*u);
    p.cylinder(.020*u,.020*u,.028*u,-.022*u,bowY+.016*u,bowSec.z,m.port,this.root,[Math.PI/2,0,0],8);
    p.cylinder(.020*u,.020*u,.028*u,.022*u,bowY+.016*u,bowSec.z,m.green,this.root,[Math.PI/2,0,0],8);
    const rail=p.pipe([[-dw*.72,.06*u,-dd*.95],[dw*.72,.06*u,-dd*.95],[dw*.72,.06*u,dd*.95],[-dw*.72,.06*u,dd*.95],[-dw*.72,.06*u,-dd*.95]],.018*u,m.rail,g,true,28,5);this.railAudit.push(rail.userData.pathAudit);
    for(let i=0;i<2+(d.motif%3);i++){const side=i%2?-1:1;this.trinket(side*dw*.5,.06*u,lerp(-dd*.8,dd*.7,this.fitR.next()),u,g,this.fitR,null,true);}
    const be=new THREE.Group();this.root.add(be);this.attach(be,.965,.5,1,.012);p.torus(.055*u,.015*u,0,0,0,m.metal,be,null,TAU,6,12);
    this.helm={group:g,start:V(hx*.35,1.62*u,lz-.78*u),minX:-dw*.68,maxX:dw*.68,minZ:-dd*.92,maxZ:dd*.92,unit:u};
    this.equipment.add('Open center-console helm with T-top');
  }
  deckHardware(){
    const d=this.dna,p=this.p,m=this.m,r=d.stream('hardware'),u=clamp(d.L/38,.5,2.2);
    const n=r.int(4,8);
    for(let i=0;i<n;i++){
      const t=i%2===0?r.range(.6,.92):r.range(.04,.32),side=i<n/2?1:-1,s=this.hull.section(t),x=side*s.width*.80,z=s.z,y=this.hull.deckHeight(z,x)+.012*u,g=new THREE.Group();g.position.set(x,y,z);this.root.add(g);
      const cw=r.range(.16,.32)*u;p.box(cw,.032*u,.055*u,0,.022*u,0,m.metal,g);for(const e of[-1,1])p.box(.04*u,.065*u,.055*u,e*cw*.42,.005*u,0,m.metal,g);
      p.box(cw*1.18,.012*u,.085*u,0,.006*u,0,m.dark,g);
    }
    const bow=this.hull.section(.98),be=new THREE.Group();be.position.set(0,this.hull.deckHeight(bow.z,0)+.012*u,bow.z);this.root.add(be);p.torus(.06*u,.016*u,0,.025*u,0,m.metal,be,null,TAU,6,12);p.round(.14*u,.018*u,.09*u,0,.008*u,0,m.dark,be,.006*u);
    for(let i=0;i<r.int(2,4);i++){const g=new THREE.Group();this.root.add(g);this.attach(g,r.range(.12,.5),.08,i%2?1:-1,.004);p.cylinder(.032*u,.032*u,.018*u,0,0,0,m.dark,g,[Math.PI/2,0,0],8);}
    this.equipment.add('Mooring cleats, bow eye and deck scuppers');
  }
  lifeAboard(){
    const d=this.dna,p=this.p,m=this.m,r=this.r;if(d.tier===4)return;
    const u=d.tier===0?.72:clamp(d.L/38,.45,2.2),items=(d.tier===0?3:2)+(d.motif%4)+(d.tier>=2?2:0);
    const lr=d.stream('life-aboard');
    for(let i=0;i<items;i++){
      const t=0.12+((d.hash+i*97)%80)/100*0.7,s=this.hull.section(t),side=((d.ornament+i)%2)?-1:1;
      const x=side*s.width*r.range(.15,.55),z=s.z,y=this.hull.deckHeight(z,x)+.04;
      if(d.tier>0&&Math.abs(z-(this.bridgeZ??d.bridgeZ))<(this.houseL||d.bridgeL)*.6)continue;
      if(lr.next()>.45){this.trinket(x,y,z,u,this.root,lr);continue;}
      const kind=(d.motif+i+d.layoutBit)%7;
      if(kind===0){p.round(.28*u,.22*u,.36*u,x,y+.11*u,z,m.crate,this.root,.04*u);p.round(.26*u,.04*u,.34*u,x,y+.23*u,z,m.dark,this.root,.02*u);}
      else if(kind===1){p.cylinder(.11*u,.13*u,.22*u,x,y+.11*u,z,r.pick([m.orange,m.accent,m.rubber]),this.root,null,10);p.torus(.12*u,.012*u,x,y+.22*u,z,m.rope,this.root,[Math.PI/2,0,0],TAU,5,12);}
      else if(kind===2){p.round(.34*u,.18*u,.22*u,x,y+.09*u,z,m.dark,this.root,.03*u);p.round(.32*u,.04*u,.20*u,x,y+.19*u,z,m.accent,this.root,.02*u);}
      else if(kind===3){p.cylinder(.09*u,.08*u,.28*u,x,y+.14*u,z,m.metal,this.root,null,10);p.sphere(.09*u,.05*u,.09*u,x,y+.30*u,z,m.metal,this.root);}
      else if(kind===4){this.ropeCoil(x,y,z,.16*u);}
      else if(kind===5){p.round(.16*u,.12*u,.16*u,x,y+.06*u,z,m.orange,this.root,.04*u);p.cylinder(.03*u,.03*u,.18*u,x,y+.18*u,z,m.wood,this.root,null,8);}
      else {p.round(.20*u,.10*u,.14*u,x,y+.05*u,z,m.bookMats[i%5],this.root,.02*u);}
    }
    this.equipment.add('Seeded working clutter unique to this brief');
  }
}
