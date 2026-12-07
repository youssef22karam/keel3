import * as THREE from 'three';
import {TAU, V, clamp, lerp} from '../util.js';
import {VesselBuilder} from '../vessel-builder.js';
import {HullSculptor} from '../hull-sculptor.js';
Object.assign(VesselBuilder.prototype,{
  // Lays out the working deck. Gear is drawn from the archetype's list and placed along the
  // longer of the two open decks, nearest the house first, so every arrangement stays coherent.
  outfit(){
    const d=this.dna,p=this.p,m=this.m,h=this.hull,su=this.su(),G=d.gear,r=d.stream('outfit'),dk=h.mainDeckY;
    const stern=-d.L*.5+h.th+d.L*.03,bowEnd=h.focsle?(h.focsle-.5)*d.L-.3*su:d.L*.33;
    const aft={z0:stern,z1:this.houseBack-.35*su},fore={z0:this.houseFront+.35*su,z1:bowEnd};
    aft.len=Math.max(0,aft.z1-aft.z0);fore.len=Math.max(0,fore.z1-fore.z0);
    const aftWork=aft.len>=fore.len,Z=aftWork?aft:fore,dir=aftWork?-1:1;let near=aftWork?Z.z1:Z.z0;const far=aftWork?Z.z0:Z.z1;
    const f=k=>lerp(near,far,k),hw=z=>h.measure(z).half,used=[];
    const claim=(z,half)=>{const a=z-half,b=z+half;if(a<Math.min(near,far)-.05||b>Math.max(near,far)+.05||hw(z)<.45*su)return false;if(used.some(q=>a<q[1]&&b>q[0]))return false;used.push([a,b]);return true;};
    const rig=this.liveGroup('Fishing rig');this.rigGroup=rig;this.work=Z;
    const add=text=>this.equipment.add(text),len=()=>Math.abs(far-near);
    if(Z.len>1.2*su){
      if(G.has('shelter')&&len()>5*su){const a=f(0),b=f(.52);this.shelter(a,b);near=f(.56);add('Enclosed shelter deck over the processing line');}
      const wantsMast=['mast','crow','shrimpbooms','beams','powerblock','lamps','trollpoles'].some(k=>G.has(k));
      if(wantsMast){
        const z=f(.1),ht=(d.tier===1?clamp(d.L*.42,3,7.5):d.tier===2?clamp(d.L*.34,7,15):clamp(d.L*.2,12,28))*lerp(.85,1.2,r.next());
        if(claim(z,.3*su)){this.gearMast(z,ht);add('Working mast with stays and deck lights');}
      }
      const M=this.mainMast;
      if(M&&G.has('crow')){p.cylinder(.46*su,.38*su,.7*su,0,M.dk+M.ht*.7,M.z,m.body,this.root,null,10);p.torus(.47*su,.03*su,0,M.dk+M.ht*.7+.36*su,M.z,m.accent,this.root,[Math.PI/2,0,0],TAU,5,12);add('Crow\'s nest lookout');}
      if(M&&G.has('shrimpbooms')){
        const Lb=d.B*r.range(.9,1.15);
        for(const s of[-1,1]){const b=this.boom(dir,Lb,.72,s*1.45,rig,m.body);p.mesh(new THREE.ConeGeometry(.5*su,Lb*.55,7,1,true),m.netting,[b.x,b.y-Lb*.275,b.z],null,rig);p.box(.05*su,.75*su,1.05*su,b.x,b.y-Lb*.55-.3*su,b.z,m.wood,rig);p.rod(b,V(s*h.measure(M.z).width,h.measure(M.z).sheer,M.z+dir*Lb*.5),.006*su,m.steel,rig,4);}
        add('Double-rig outrigger booms with otter trawls');
      }
      if(M&&G.has('beams')){
        const Lb=d.B*r.range(.85,1.05),bl=d.B*.7;
        for(const s of[-1,1]){const b=this.boom(dir,Lb,.4,s*1.4,rig,m.accent),y=b.y-1.1*su;p.cylinder(.08*su,.08*su,bl,b.x,y,b.z,m.dark,rig,[Math.PI/2,0,0],8);for(const e of[-1,1]){p.box(.07*su,.55*su,.5*su,b.x,y-.2*su,b.z+e*bl*.5,m.dark,rig);p.rod(b,V(b.x,y,b.z+e*bl*.45),.008*su,m.steel,rig,4);}p.sphere(.55*su,.32*su,bl*.42,b.x,y-.42*su,b.z,m.net,rig);}
        add('Twin beam trawls slung from derrick booms');
      }
      if(M&&G.has('trollpoles')){
        const Lp=d.L*r.range(.5,.66),t=clamp(M.z/d.L+.5,0,1);
        for(const s of[-1,1]){const a=h.railPoint(t,s,h.th*.5),b=a.clone().add(V(s*.5*.92,.87,-.5*.38).multiplyScalar(Lp));p.rod(a,b,.028*su,m.body,rig,6);p.rod(V(0,M.top-.2*su,M.z),a.clone().lerp(b,.6),.006*su,m.steel,rig,4);for(const k of[.45,.72,1]){const q=a.clone().lerp(b,k);p.rod(q,V(q.x+s*.4,-.05,q.z-Lp*.3),.004*su,m.rope,rig,4);}}
        add('Trolling poles with tag lines');
      }
      if(G.has('netdrum')){const z=f(.3);if(claim(z,.8*su)){this.netDrum(z);add('Powered net drum');}}
      if(G.has('winch')){const z=f(.2);if(claim(z,.6*su)){for(const s of[-1,1]){p.cylinder(.36*su,.36*su,.8*su,s*.62*su,dk+.5*su,z,m.net,this.root,[0,0,Math.PI/2],10);for(const e of[-1,1])p.cylinder(.46*su,.46*su,.07*su,s*.62*su+e*.4*su,dk+.5*su,z,m.accent,this.root,[0,0,Math.PI/2],10);}p.round(.5*su,.7*su,.85*su,0,dk+.4*su,z,m.accent,this.root,.06*su);add('Split trawl winches');}}
      if(G.has('gantry')){
        const z=aftWork?f(.96):f(.55),ht=clamp(d.L*.13,2.6,13);
        if(aftWork||claim(z,.35*su)){const g=this.gantry(z,ht,aftWork?-.25*su:0);if(G.has('doors'))for(const s of[-1,1]){p.box(.07*su,1.4*su,1.0*su,s*(g.x-.16*su),dk+.95*su,z+.9*su,m.dark,this.root,[0,0,s*.08]);p.box(.075*su,.2*su,1.02*su,s*(g.x-.16*su),dk+1.2*su,z+.9*su,m.accent,this.root,[0,0,s*.08]);}add(G.has('doors')?'Stern gantry with trawl doors':'Stern gantry and towing blocks');}
      }
      if(G.has('gantry2')){const z=f(.5);if(claim(z,.3*su)){this.gantry(z,clamp(d.L*.1,2.4,11),0);add('Midships net gantry');}}
      if(G.has('potstack')){const a=f(.2),b=f(.9);if(Math.abs(b-a)>2.2){this.potStack(a,b,d.tier>=2);used.push([Math.min(a,b),Math.max(a,b)]);add('Deck load of steel crab pots');}}
      if(G.has('pots')||G.has('traps')){const a=f(.55),b=f(.98);if(Math.abs(b-a)>1.2){this.potStack(a,b,false);used.push([Math.min(a,b),Math.max(a,b)]);add(G.has('traps')?'Stacked lobster traps':'Stacked crab pots');}}
      if(M&&G.has('powerblock')){
        const b=this.boom(dir,clamp(len()*.5,2.2*su,M.ht*.95),.62,0,this.root,m.accent),pz=b.z+dir*.9*su;
        p.rod(b,V(b.x,b.y-.25*su,b.z),.012*su,m.steel,this.root,4);p.torus(.4*su,.14*su,b.x,b.y-.62*su,b.z,m.dark,this.root,[0,Math.PI/2,0],TAU,6,12);p.cylinder(.3*su,.3*su,.2*su,b.x,b.y-.62*su,b.z,m.accent,this.root,[0,0,Math.PI/2],10);
        if(claim(pz,1.1*su)){p.pipe([[0,b.y-1*su,b.z],[0,(b.y+dk)*.5,b.z+dir*.35*su],[0,dk+.5*su,pz]],.11*su,m.net,this.root,false,8,5);this.netPile(pz,hw(pz)*.7);}
        add('Hydraulic power block and seine net');
      }else if(G.has('netpile')){const z=f(.8);if(claim(z,1.1*su))this.netPile(z,hw(z)*.7);}
      if(G.has('dredges')){const z=f(.72);if(claim(z,.9*su)){for(const s of[-1,1]){const x=s*hw(z)*.45;p.box(1.3*su,.06*su,1.5*su,x,dk+.2*su,z,m.steel,this.root,[.12,0,0]);p.sphere(.6*su,.16*su,.8*su,x,dk+.16*su,z-.9*su,m.net,this.root);}add('Scallop dredges and chain bags');}}
      if(G.has('tanks')){const z=f(.9);if(claim(z,.95*su)){for(const s of[-1,1]){p.cylinder(.8*su,.8*su,.95*su,s*Math.min(.9*su,hw(z)*.5),dk+.48*su,z,m.body,this.root,null,12);p.torus(.8*su,.04*su,s*Math.min(.9*su,hw(z)*.5),dk+.95*su,z,m.accent,this.root,[Math.PI/2,0,0],TAU,5,12);}add('Live-bait tanks');}}
      if(G.has('skiff')){const z=aftWork?f(.95):f(.7);if(hw(z)>1.1*su&&(aftWork||claim(z,1.6*su))){this.tender(0,dk+.55*su,z-(aftWork?.2*su:0),Math.min(3.6*su,hw(z)*2.2),aftWork?-.32:0);add('Seine skiff carried on deck');}}
      if(G.has('hatch')||d.tier>=2){const z=f(.42),w=hw(z)*.6,l=Math.min(d.L*.07,len()*.2);if(claim(z,l*.5+.1)){p.box(w,.15*su,l,0,dk+.08*su,z,m.dark,this.root);p.box(w*.94,.1*su,l*.94,0,dk+.2*su,z,m.body,this.root);for(const s of[-1,1])p.box(.1*su,.05*su,l*.3,s*w*.3,dk+.27*su,z,m.metal,this.root);add('Fish-hold hatch');}}
      if(G.has('crane')){const z=f(.48),x=hw(z)*.55;if(x>.9*su){this.crane(x,dk,z,Math.max(.5,su*.9));add('Knuckle-boom deck crane');}}
      if(G.has('crane2')){const z=f(.78),x=-hw(z)*.55;if(-x>.9*su){this.crane(x,dk,z,Math.max(.5,su*.8));}}
      if(G.has('totes')){const z=f(.62),x=-hw(z)*.5;if(hw(z)>.9*Math.max(.75,su)&&!used.some(q=>z>q[0]&&z<q[1])){this.totes(x,z,r.int(2,5));add('Insulated fish totes');}}
      if(G.has('buoys')){const z=f(.14),x=hw(z)*.62;if(hw(z)>.7*su){this.buoys(x,z);add('Marker buoys and highflyers');}}
      if(G.has('hauler')){const z=f(.12);this.hauler(z,1);add('Hydraulic pot hauler and davit');}
      if(M&&G.has('lamps')){
        const z1=f(.95),x=hw((M.z+z1)*.5)*.8,y=M.dk+M.ht*.6,n=Math.min(14,Math.max(4,Math.round(Math.abs(z1-M.z)/(1.25*su))));
        p.cylinder(.04*su,.055*su,y-dk,0,(y+dk)*.5,z1,m.body,this.root,null,6);for(const z of[M.z,z1])p.box(x*2,.05*su,.05*su,0,y,z,m.body,this.root);
        for(const s of[-1,1]){p.rod([s*x,y,M.z],[s*x,y,z1],.008*su,m.dark,this.root,4);for(let k=0;k<n;k++){const z=lerp(M.z,z1,(k+.5)/n);p.cylinder(.15*su,.05*su,.1*su,s*x,y-.07*su,z,m.steel,this.root,null,8);p.sphere(.11*su,.14*su,.11*su,s*x,y-.2*su,z,m.led,this.root);}}
        add('Twin strings of squid attraction lamps');
      }
      if(G.has('jiggers')){const n=Math.min(8,Math.max(2,Math.round(len()/(2.2*su))));for(const s of[-1,1])for(let k=0;k<n;k++){const P=h.railPoint(clamp(f((k+.5)/n)/d.L+.5,0,1),s,h.th*.5);p.box(.3*su,.3*su,.34*su,P.x-s*.1*su,P.y+.16*su,P.z,m.accent,this.root);p.cylinder(.16*su,.16*su,.3*su,P.x+s*.16*su,P.y+.2*su,P.z,m.steel,this.root,[Math.PI/2,0,0],8);p.rod([P.x,P.y+.3*su,P.z],[P.x+s*.7*su,P.y+.5*su,P.z],.012*su,m.steel,rig,4);}add('Automatic jigging machines along both rails');}
      if(G.has('chair')){const z=aft.z0+aft.len*.45;if(aft.len>2&&hw(z)>.8){p.cylinder(.07,.1,.5,0,dk+.25,z,m.chrome,this.root,null,8);p.round(.5,.1,.5,0,dk+.55,z,m.leather,this.root,.04);p.round(.5,.5,.09,0,dk+.82,z+.24,m.leather,this.root,.04,[.15,0,0]);p.box(.4,.03,.2,0,dk+.3,z-.42,m.metal,this.root);add('Fighting chair in the cockpit');}}
      if(G.has('steadysail')&&aft.len>2.5*su&&!G.has('gantry')&&!G.has('skiff')&&!G.has('potstack')&&!G.has('sternreel')){
        const z=aft.z0+Math.min(aft.len*.2,1.2*su),ht=clamp(d.L*.3,2.6,9),col={material:m.matCanvas,color:r.pick(['#8a4b34','#c9b48a','#a8402f','#d9d2bd'])},bz=z-Math.min(ht*.42,z-aft.z0+.6*su);
        p.cylinder(.03*su,.045*su,ht,0,dk+ht*.5,z,m.body,this.root,null,6);p.rod([0,dk+ht*.36,z],[0,dk+ht*.36,bz],.022*su,m.body,rig,5);
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([0,dk+ht*.96,z-.03,0,dk+ht*.38,z-.03,.02,dk+ht*.38,bz],3));geo.computeVertexNormals();p.mesh(geo,col,[0,0,0],null,rig);add('Steadying sail on a mizzen');
      }
    }
    // Reels, pulpits, rods and other gear that lives at the ends of the boat.
    if(G.has('sternreel')&&aft.len>1.6*su){this.reel(aft.z0+.75*su,false);add('Stern gillnet reel and roller');}
    if(G.has('bowreel')){const z=Math.min(d.L*.3,(h.focsle?h.focsle-.5:.3)*d.L+1*su);this.reel(z,true);add('Bow-mounted gillnet reel and roller');}
    if(G.has('pulpit')){
      const tip=h.railPoint(1,1,1e3),lp=d.L*.16,w=.42*su;
      p.box(w,.05*su,lp+.8*su,0,tip.y+.03*su,tip.z+lp*.5-.4*su,m.wood,this.root);for(const s of[-1,1])p.rod([s*w*.4,tip.y,tip.z+lp*.9],h.point(1,.45,1),.014*su,m.steel,this.root,4);
      this.railing([[-w*.5,tip.y+.05*su,tip.z+lp*.55],[-w*.5,tip.y+.05*su,tip.z+lp],[w*.5,tip.y+.05*su,tip.z+lp],[w*.5,tip.y+.05*su,tip.z+lp*.55]],.85,this.root,.016*su);add('Harpoon pulpit over the stem');
    }
    if(G.has('rods')||G.has('outriggers'))this.sportRig(rig,G.has('outriggers'));
    if(G.has('tyres')){const n=r.int(2,4);for(const s of[-1,1])for(let k=0;k<n;k++){const g=new THREE.Group();this.root.add(g);this.attach(g,lerp(.22,.74,(k+.5)/n),.86,s,.1*su);p.torus(.26*su,.105*su,0,0,0,m.rubber,g,null,TAU,6,12);}add('Tyre fenders along the topsides');}
    if(G.has('helideck')){
      const z=d.L*.36,s=h.measure(z),R=Math.max(s.half*1.25,d.B*.2),y=Math.max(s.deck+3.2*su,s.sheer+1.6*su),pts=[];
      for(let i=0;i<8;i++)pts.push([Math.cos(i*TAU/8+TAU/16)*R,Math.sin(i*TAU/8+TAU/16)*R+z]);
      p.slab(pts,y,.14*su,{material:m.matPaint,color:'#3d5448'},this.root,.03*su);p.torus(R*.62,.05*su,0,y+.2*su,z,m.rail,this.root,[Math.PI/2,0,0],TAU,4,20);
      p.label('H',R*.6,R*.6,0,y+.19*su,z,m.label('H','#e1e3cc',null,1,500),this.root,[-Math.PI/2,0,0]);
      for(const sx of[-1,1])for(const sz of[-1,1])p.rod([sx*s.half*.7,s.deck,z+sz*R*.4],[sx*R*.5,y,z+sz*R*.5],.09*su,m.body,this.root,6);add('Bow helideck');
    }
    if(G.has('lifeboat')&&this.tierTop&&d.tiers>1){
      const y0=h.mainDeckY+d.tierH,z=this.houseBack+Math.min(this.houseL*.3,3*su);
      for(const s of[-1,1]){const x=s*(this.houseW*.5-.75*su);p.mesh(new THREE.CapsuleGeometry(.52*su,1.7*su,3,10),m.floats[0],[x,y0+.78*su,z],[Math.PI/2,0,0]);p.box(.7*su,.3*su,1.2*su,x,y0+1.2*su,z,m.rail,this.root);for(const e of[-1,1]){p.rod([x-s*.5*su,y0,z+e*.9*su],[x-s*.5*su,y0+1.7*su,z+e*.9*su],.05*su,m.body,this.root,5);p.rod([x-s*.5*su,y0+1.7*su,z+e*.9*su],[x+s*.2*su,y0+1.75*su,z+e*.9*su],.05*su,m.body,this.root,5);}}
      add('Enclosed lifeboats on davits');
    }
    if(!rig.children.length){rig.removeFromParent();this.rigGroup=null;}
  },
  gearMast(z,ht){
    const p=this.p,m=this.m,su=this.su(),h=this.hull,dk=h.deckHeight(z),s=h.measure(z),r=.075*su*clamp(ht/(8*su),.7,1.5);
    p.cylinder(r*.55,r,ht,0,dk+ht*.5,z,m.body,this.root,null,8);p.cylinder(r*1.6,r*1.8,.14*su,0,dk+.07*su,z,m.dark,this.root,null,8);
    p.box(ht*.2,.045*su,.07*su,0,dk+ht*.8,z,m.body,this.root);p.cylinder(.05*su,.05*su,.09*su,0,dk+ht+.045*su,z,m.led,this.root,null,8);
    for(const sd of[-1,1]){p.rod([sd*ht*.1,dk+ht*.8,z],[sd*s.width*.97,s.sheer,z-ht*.08],.007*su,m.steel,this.root,4);p.rod([0,dk+ht*.97,z],[sd*s.width*.97,s.sheer,z+ht*.1],.007*su,m.steel,this.root,4);}
    this.mainMast={z,ht,dk,top:dk+ht,r};
  },
  // A derrick boom stepped on the working mast. yaw swings it from fore-and-aft toward the beam.
  boom(dz,len,elev,yaw=0,parent=this.root,mat=this.m.accent){
    const M=this.mainMast,su=this.su(),a=V(0,M.dk+Math.min(M.ht*.16,1.2*su),M.z),c=Math.cos(elev),b=a.clone().addScaledVector(V(Math.sin(yaw)*c,Math.sin(elev),dz*Math.cos(yaw)*c),len);
    this.p.rod(a,b,.05*su*clamp(len/(6*su),.6,1.5),mat,parent,6);this.p.rod(V(0,M.top-.1*M.ht,M.z),b,.008*su,this.m.steel,parent,4);return b;
  },
  netDrum(z){
    const p=this.p,m=this.m,su=this.su(),h=this.hull,dk=h.deckHeight(z),span=Math.min(h.measure(z).half*1.25,5.5*su),R=.6*su;
    const winch=new THREE.Group();winch.position.set(0,dk+R*1.3,z);this.root.add(winch);
    p.cylinder(R,R,span*.66,0,0,0,m.net,winch,[0,0,Math.PI/2],12);
    for(const s of[-1,1]){p.cylinder(R*1.2,R*1.2,.1*su,s*span*.35,0,0,m.accent,winch,[0,0,Math.PI/2],12);p.box(.15*su,R*1.5,R*1.6,s*span*.4,-R*.55,0,m.accent,winch);p.box(.5*su,.1*su,R*2.2,s*span*.4,-R*1.25,0,m.dark,winch);}
    for(let j=0;j<7;j++)p.torus(R+.01,.022*su,-span*.3+j*span*.1,0,0,m.rope,winch,[0,Math.PI/2,0],TAU,4,10);
  },
  gantry(z,ht,lean=0){
    const p=this.p,m=this.m,su=this.su(),h=this.hull,dk=h.deckHeight(z),x=h.measure(z).half*.9,r=.11*su*clamp(ht/(6*su),.7,1.6),top=dk+ht,zt=z+lean,brace=z+ht*.38;
    for(const s of[-1,1]){
      p.rod([s*x,dk,z],[s*x*.94,top,zt],r,m.accent,this.root,6);p.rod([s*x,dk,brace],[s*x*.95,dk+ht*.62,z+lean*.62],r*.6,m.accent,this.root,6);
      p.box(r*4,.1*su,r*4,s*x,dk+.05*su,z,m.dark,this.root);p.torus(.2*su,.06*su,s*x*.45,top-r*1.1-.26*su,zt,m.dark,this.root,[0,Math.PI/2,0],TAU,5,10);
    }
    p.box(x*1.88+r*2,r*2.2,r*2.4,0,top,zt,m.accent,this.root);p.cylinder(.05*su,.05*su,.1*su,0,top+r*1.1+.05*su,zt,m.led,this.root,null,6);
    return{x,top,zt};
  },
  potStack(z0,z1,big){
    const p=this.p,m=this.m,su=this.su(),h=this.hull,r=this.dna.stream('pots:'+big),dk=h.mainDeckY,pw=big?2.1:.95,ph=big?.9:.42,pd=big?2.1:.62;
    const a=Math.min(z0,z1),b=Math.max(z0,z1),nz=Math.min(big?7:6,Math.floor((b-a)/pd)),cols=[r.pick(['#3b3f3c','#5a4636','#2f4a43','#a88a2a','#3a4d66','#7a3b30']),'#4b4b45','#6a5a44'].map(c=>({material:m.matPaint,color:c}));let count=0;
    for(let k=0;k<nz;k++){
      const z=a+(k+.5)*(b-a)/nz,wd=h.measure(z).half*2-.3,nx=Math.min(big?4:5,Math.floor(wd/pw)),tall=r.int(big?2:1,big?5:4);
      for(let i=0;i<nx;i++){
        const x=(i-(nx-1)/2)*pw,lv=Math.max(1,tall-r.int(0,1));
        for(let j=0;j<lv&&count<110;j++,count++)p.box(pw*.93,ph*.9,pd*.93,x,dk+ph*(j+.5),z,cols[(i+j+k)%3],this.root);
        if(r.next()<.3)p.sphere(.2*su,.23*su,.2*su,x+r.range(-.2,.2),dk+ph*lv+.2*su,z,r.pick(m.floats),this.root);
      }
    }
    this.occupied.push([a,b]);
  },
  netPile(z,w){
    const p=this.p,m=this.m,su=this.su(),r=this.dna.stream('net-pile'),dk=this.hull.deckHeight(z);
    for(let i=0;i<4;i++)p.sphere(w*r.range(.5,.8),.3*su*r.range(.8,1.3),1.1*su*r.range(.7,1.1),r.range(-.2,.2)*w,dk+.2*su,z+r.range(-.5,.5)*su,m.net,this.root);
    const c=r.pick(m.floats);for(let k=0;k<12;k++){const a=k*TAU/12;p.sphere(.09*su,.09*su,.09*su,Math.cos(a)*w*.62,dk+.4*su+Math.sin(a*2)*.05*su,z+Math.sin(a)*.85*su,c,this.root);}
    this.occupied.push([z-1.1*su,z+1.1*su]);
  },
  // A real little boat, lofted by the same sculptor as its mother ship.
  tender(x,y,z,L,pitch=0){
    const d=this.dna,g=new THREE.Group();g.position.set(x,y,z);g.rotation.x=pitch;this.root.add(g);
    const hull=new HullSculptor(d,{L,B:L*.42,D:L*.07,F:L*.11,th:L*.012,bowRise:L*.04,sternRise:0,sternWidth:.86,sheerType:'sweep',sectionType:'round',bilge:1.2,bilgeBow:.7,stem:'raked',bowRake:1,sternRake:.2,keelAft:.1,keelFore:.7,maxBeamAt:.42,bowFull:.8,bowPow:2.2,focsle:0,deckDrop:L*.07,sectionCount:14,yMin:this.hull.yMin,yMax:this.hull.yMax});
    hull.build(this.p,this.m,g,this.hull);
  },
  totes(x,z,n){
    const p=this.p,m=this.m,su=Math.max(.75,this.su()),r=this.dna.stream('totes'),dk=this.hull.deckHeight(z),sx=x<0?1:-1;
    for(let i=0;i<n;i++){
      const c=r.pick(m.tubs),xx=x+(i%2)*.98*su*sx,zz=z+Math.floor(i/2)*.9*su,lv=r.int(1,2);
      for(let j=0;j<lv;j++){p.round(.92*su,.6*su,.82*su,xx,dk+.3*su+j*.64*su,zz,c,this.root,.05*su);p.box(.95*su,.05*su,.85*su,xx,dk+.61*su+j*.64*su,zz,m.ivory,this.root);}
    }
  },
  buoys(x,z){
    const p=this.p,m=this.m,su=Math.max(.75,this.su()),r=this.dna.stream('buoys'),dk=this.hull.deckHeight(z),R=.2*su;
    for(let i=0;i<r.int(3,6);i++)p.sphere(R,R*1.2,R,x+r.range(-.3,.3)*su,dk+R*1.1,z+r.range(-.6,.6)*su,r.pick(m.floats),this.root);
    for(let i=0;i<2;i++){const xx=x+.16*i*su,zz=z+.4*su*(i-.5),c=r.pick(m.floats);p.rod([xx,dk,zz],[xx+.12*su,dk+2.7*su,zz],.014*su,m.dark,this.root,4);p.box(.02*su,.3*su,.42*su,xx+.12*su,dk+2.5*su,zz-.23*su,c,this.root);p.sphere(.13*su,.17*su,.13*su,xx+.04*su,dk+.9*su,zz,c,this.root);}
  },
  hauler(z,s){
    const p=this.p,m=this.m,su=Math.max(.75,this.su()),h=this.hull,x=s*Math.max(0,h.measure(z).half-.14*su),dk=h.deckHeight(z);
    p.cylinder(.05*su,.065*su,1.8*su,x,dk+.9*su,z,m.steel,this.root,null,8);p.rod([x,dk+1.8*su,z],[x+s*.8*su,dk+2.1*su,z],.04*su,m.steel,this.root,6);
    p.torus(.12*su,.035*su,x+s*.8*su,dk+1.92*su,z,m.dark,this.root,[0,Math.PI/2,0],TAU,5,10);p.cylinder(.22*su,.22*su,.1*su,x-s*.05*su,dk+1.05*su,z+.4*su,m.accent,this.root,[0,0,Math.PI/2],10);
  },
  reel(z,bow){
    const p=this.p,m=this.m,su=Math.max(.7,this.su()),h=this.hull,s=h.measure(z),dk=s.deck,w=Math.min(s.half*1.3,2.4*su),R=.5*su;
    if(s.half<.5*su)return;
    p.cylinder(R,R,w*.8,0,dk+R*1.5,z,m.net,this.root,[0,0,Math.PI/2],12);
    for(const e of[-1,1]){p.cylinder(R*1.45,R*1.45,.06*su,e*w*.42,dk+R*1.5,z,m.accent,this.root,[0,0,Math.PI/2],12);p.box(.1*su,R*1.5,.5*su,e*w*.47,dk+R*.75,z,m.steel,this.root);}
    const t=bow?.985:.004,P=h.railPoint(t,1,1e3),rw=bow?.5*su:Math.min(h.transomHalf*1.2,1.6*su);
    p.cylinder(.09*su,.09*su,rw,0,P.y+.14*su,P.z+(bow?-.2*su:.12*su),m.steel,this.root,[0,0,Math.PI/2],8);for(const e of[-1,1])p.box(.05*su,.3*su,.08*su,e*rw*.5,P.y+.1*su,P.z+(bow?-.2*su:.12*su),m.dark,this.root);
  },
  shelter(z0,z1){
    const p=this.p,m=this.m,su=this.su(),h=this.hull,d=this.dna,a=Math.min(z0,z1),b=Math.max(z0,z1),dk=h.mainDeckY,pts=[],n=8;
    for(let i=0;i<=n;i++){const z=lerp(a,b,i/n);pts.push([-(h.measure(z).half+h.th*.4),z]);}
    for(let i=n;i>=0;i--){const z=lerp(a,b,i/n);pts.push([h.measure(z).half+h.th*.4,z]);}
    const top=Math.max(dk+2.3*Math.max(1,su*.8),h.measure((a+b)*.5).sheer+1.3*su);
    p.slab(pts,dk,top-dk,m.body,this.root,0);p.slab(pts,top,.06*su,m.deck,this.root,0);
    const mid=(a+b)*.5,x=h.measure(mid).half+h.th*.4;
    for(const s of[-1,1])for(const k of[.25,.75]){const z=lerp(a,b,k),xx=h.measure(z).half+h.th*.4+.01;p.box(.03*su,.7*su,1.3*su,s*xx,top-.75*su,z,m.pane,this.root);}
    this.railing([[-x,top+.06*su,a],[-x,top+.06*su,b]],Math.max(.95,su*.9));this.railing([[x,top+.06*su,a],[x,top+.06*su,b]],Math.max(.95,su*.9));
    this.occupied.push([a,b]);
  },
  // Rod holders along the gunwale and, for sport boats, a pair of outrigger poles.
  sportRig(rig,outriggers){
    const d=this.dna,p=this.p,m=this.m,h=this.hull,G=d.outrigger,dark=m.dark,metal=m.steel,n=clamp(G.rods,2,5);
    for(const side of[-1,1])for(let i=0;i<n;i++){
      const t=lerp(.08,.3,i/Math.max(1,n-1)),a=h.railPoint(t,side,h.th*.5),len=lerp(1.9,2.6,(i%3)/2),tip=a.clone().add(V(side*len*.4,len*.84,-len*.34));
      p.cylinder(.03,.034,.22,a.x,a.y+.06,a.z,metal,this.root,[-.3,0,side*.22],6);p.rod(a,a.clone().lerp(tip,.14),.02,m.rubber,rig,5);p.rod(a.clone().lerp(tip,.14),tip,.01,dark,rig,5);
      p.rod(tip,V(tip.x+side*(1+i*.3),.02,tip.z-1.6),.0035,m.rope,rig,4);
    }
    if(outriggers&&d.cabinStyle!=='open'){
      const z=this.bridgeZ-this.D*.2,y=this.bridgeFloor+this.H*.92,reach=Math.min(d.B,7.5)*.85*G.reach,lift=Math.min(d.L,24)*.26*G.lift;
      for(const side of[-1,1]){
        const a=V(side*this.W*(d.cabinStyle==='console'?.34:.5),y,z),b=a.clone().add(V(side*reach,lift,-lift*.55));
        p.rod(a,b,G.style==='truss'?.03:.022,G.style==='carbon'?dark:metal,rig,6);if(G.style==='truss')p.rod(a.clone().add(V(0,-.5,0)),a.clone().lerp(b,.6),.014,metal,rig,5);
        for(const k of[.5,1]){const q=a.clone().lerp(b,k);p.rod(q,V(q.x+side*.5,.02,q.z-lift*.9),.0035,m.rope,rig,4);}
      }
      this.equipment.add('Paired outriggers and gunwale rod holders');
    }else this.equipment.add('Gunwale rod holders');
  }
});
