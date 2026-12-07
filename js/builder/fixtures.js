import * as THREE from 'three';
import {TAU, V} from '../util.js';
import {VesselBuilder} from '../vessel-builder.js';

Object.assign(VesselBuilder.prototype,{
  monitor(kind,x,y,z,w,h,u,g){
    const p=this.p,m=this.m;
    const screen=new THREE.Group();screen.name=kind+' display';screen.position.set(x,y,z);
    screen.rotation.order='YXZ';screen.rotation.set(-.38,Math.PI,0);g.add(screen);
    p.round(w+.07*u,h+.09*u,.055*u,0,0,0,m.rubber,screen,.020*u);
    p.mesh(new THREE.PlaneGeometry(w,h),m.display(kind),[0,0,.034*u],null,screen);
    // Pedestal stanchion into the console top (tiny < 0.15 m buttons & knobs omitted):
    p.round(.085*u,.10*u,.060*u,x,y-h*.46-.05*u,z-.015*u,m.dark,g,.016*u);
    const action=kind==='radar'?'radar':kind==='chart'?'chart':null;
    if(action)this.addHitBox(g,[x,y,z],[w+.08*u,h+.10*u,.24*u],action);
  },
  steeringWheel(x,y,z,u,g){
    const p=this.p,m=this.m,w=this.liveGroup('Helm steering wheel',g,[x,y,z],'wheel');
    w.rotation.x=-.18;this.wheel=w;
    const R=.24*u,classic=this.dna.steeringStyle==='classic';
    const baseMat=classic?m.matWood:m.matDark;
    const wheelSlot=color=>({material:baseMat,color});
    const wRim=wheelSlot(classic?m.wood.color:m.rubber.color);
    const wChrome=wheelSlot(m.chrome.color);
    const wTrim=wheelSlot(m.trim.color);
    const wDark=wheelSlot(m.dark.color);
    p.torus(R,.024*u,0,0,0,wRim,w,null,TAU,8,16);
    const spokes=classic?6:3;
    for(let i=0;i<spokes;i++){
      const a=i*TAU/spokes,tip=[Math.sin(a)*R,Math.cos(a)*R,0];
      p.rod([0,0,.022*u],tip,.012*u,wChrome,w,6);
      if(classic){
        const profile=[new THREE.Vector2(.010*u,0),new THREE.Vector2(.018*u,.012*u),new THREE.Vector2(.016*u,.052*u),new THREE.Vector2(.010*u,.068*u)];
        const handle=p.mesh(new THREE.LatheGeometry(profile,8),wRim,[Math.sin(a)*R,Math.cos(a)*R,0],null,w);
        handle.quaternion.setFromUnitVectors(V(0,1,0),V(Math.sin(a),Math.cos(a),0));
      }
    }
    p.cylinder(.055*u,.065*u,.060*u,0,0,.012*u,wTrim,w,[Math.PI/2,0,0],12);
    p.cylinder(.038*u,.038*u,.008*u,0,0,.048*u,wDark,w,[Math.PI/2,0,0],10);
  },
  switchPanel(x,y,z,u,g,width){
    const p=this.p,m=this.m;
    if(Math.max(width,.21*u)<.15)return;
    const panel=new THREE.Group();panel.position.set(x,y,z);panel.rotation.x=-Math.PI/2;g.add(panel);
    p.round(width,.21*u,.022*u,0,0,0,m.dark,panel,.016*u);
  },
  compass(x,y,z,u,g){
    const p=this.p,m=this.m;
    if(.18*u<.15)return;
    p.cylinder(.078*u,.090*u,.045*u,x,y+.022*u,z,m.trim,g,null,12);
    p.mesh(new THREE.CircleGeometry(.068*u,12),m.dial('barometer'),[x,y+.048*u,z],[-Math.PI/2,0,0],g);
    p.sphere(.070*u,.030*u,.070*u,x,y+.055*u,z,m.glass,g);
  },
  helmSeat(x,z,u,g){
    const p=this.p,m=this.m;
    if(this.dna.grade==='workboat'){
      const stool=new THREE.Group();stool.position.set(x,0,z);g.add(stool);stool.name='Helm stool';
      p.cylinder(.21*u,.24*u,.035*u,0,.07*u,0,m.dark,stool,null,12);
      p.cylinder(.058*u,.075*u,.46*u,0,.31*u,0,m.metal,stool,null,10);
      p.cylinder(.09*u,.09*u,.10*u,0,.13*u,0,m.dark,stool,null,10);
      p.round(.50*u,.12*u,.46*u,0,.58*u,0,m.dark,stool,.035*u);
      p.round(.46*u,.14*u,.42*u,0,.66*u,0,m.leather,stool,.055*u);
      p.round(.46*u,.42*u,.12*u,0,.94*u,-.20*u,m.dark,stool,.05*u,[-.08,0,0]);
      p.round(.40*u,.36*u,.10*u,0,.95*u,-.15*u,m.leather,stool,.045*u,[-.08,0,0]);
      this.colliders.push({x,z,w:.60*u,d:.62*u});return;
    }
    const seat=new THREE.Group();seat.position.set(x,0,z);g.add(seat);seat.name='Captain suspension chair';
    p.cylinder(.22*u,.27*u,.042*u,0,.08*u,0,m.dark,seat,null,12);
    p.cylinder(.075*u,.10*u,.38*u,0,.28*u,0,m.chrome,seat,null,10);
    p.torus(.20*u,.015*u,0,.26*u,0,m.chrome,seat,[Math.PI/2,0,0],TAU,6,14);
    p.round(.58*u,.10*u,.54*u,0,.58*u,0,m.dark,seat,.040*u);
    p.round(.54*u,.13*u,.50*u,0,.66*u,.014*u,m.leather,seat,.060*u);
    p.round(.56*u,.56*u,.15*u,0,.96*u,-.22*u,m.dark,seat,.065*u,[-.10,0,0]);
    p.round(.46*u,.50*u,.12*u,0,.98*u,-.16*u,m.leather,seat,.055*u,[-.10,0,0]);
    p.round(.34*u,.14*u,.13*u,0,1.32*u,-.25*u,m.leather,seat,.050*u);
    for(const s of [-1,1]){
      p.rod([s*.24*u,.58*u,-.06*u],[s*.30*u,.86*u,-.03*u],.017*u,m.chrome,seat,6);
      p.round(.08*u,.06*u,.34*u,s*.30*u,.88*u,.03*u,m.leather,seat,.028*u);
    }
    this.colliders.push({x,z,w:.68*u,d:.72*u});
  }
});
