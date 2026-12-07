import * as THREE from 'three';
import {TAU} from '../util.js';
import {VesselBuilder} from '../vessel-builder.js';

Object.assign(VesselBuilder.prototype,{
  chartTable(x,z,w,depth,u,g){
    const p=this.p,m=this.m;
    p.box(w,.75*u,depth,x,.48*u,z,m.wood,g);
    p.box(w+.05*u,.052*u,depth+.05*u,x,.89*u,z,m.wood,g);
    p.box(w*.95,.042*u,.024*u,x,.92*u,z+depth*.5,m.trim,g);
    for(let k=0;k<3;k++){
      const y=.26*u+k*.20*u;
      p.box(w*.90,.17*u,.024*u,x,y,z+depth*.5+.012*u,m.wood,g);
    }
    p.mesh(new THREE.PlaneGeometry(w*.64,depth*.70),m.chartPaper(),[x-.05*u,.925*u,z+.020*u],[-Math.PI/2,0,-.03],g);
  },
  bookshelf(x,y,z,w,u,g){
    const p=this.p,m=this.m,r=this.fitR,d=this.dna,cap=d.grade==='luxury'?24:9;
    p.box(w+.05*u,.038*u,.23*u,x,y,z,m.wood,g);
    for(const s of [-1,1])p.box(.024*u,.30*u,.23*u,x+s*w*.51,y+.13*u,z,m.wood,g);
    p.rod([x-w*.5,y+.12*u,z+.11*u],[x+w*.5,y+.12*u,z+.11*u],.008*u,m.trim,g,6);
    let bx=x-w*.46,index=0;
    while(bx<x+w*.44){
      const bw=r.range(.036,.064)*u,bh=r.range(.18,.26)*u,mat=m.bookMats[index%5];
      if(Math.max(bw,bh,.17*u)>=.15)p.box(bw,bh,.17*u,bx+bw*.5,y+.024*u+bh*.5,z+.004*u,mat,g);
      bx+=bw+.006*u;index++;if(index>cap)break;
    }
  },
  wallClock(x,y,z,R,g,kind){
    const p=this.p,m=this.m;
    if(R*2<.15)return;
    p.cylinder(R*1.06,R*1.06,R*.20,x,y,z,m.trim,g,[Math.PI/2,0,0],12);
    p.mesh(new THREE.CircleGeometry(R*.88,12),m.dial(kind),[x,y,z+R*.12],null,g);
  },
  // Small loose props under 0.15 m dropped per interior budget:
  mug(){},
  binoculars(){},
  plant(){},
  vhf(x,y,z,u,g){
    const p=this.p,m=this.m;
    if(.20*u<.15)return;
    p.box(.20*u,.095*u,.095*u,x,y,z,m.dark,g);
  },
  deskLamp(x,y,z,u,g){
    const p=this.p,m=this.m;
    if(.36*u<.15)return;
    p.cylinder(.080*u,.095*u,.022*u,x,y+.012*u,z,m.trim,g,null,10);
    p.rod([x,y+.022*u,z],[x,y+.26*u,z],.011*u,m.trim,g,6);
    p.rod([x,y+.26*u,z],[x-.11*u,y+.36*u,z+.050*u],.011*u,m.trim,g,6);
    p.cylinder(.046*u,.095*u,.075*u,x-.11*u,y+.35*u,z+.050*u,m.trim,g,[0,0,-.3],10);
  },
  extinguisher(x,y,z,u,g){
    const p=this.p,m=this.m;
    if(.30*u<.15)return;
    p.cylinder(.064*u,.060*u,.30*u,x,y,z,m.red,g,null,10);
    p.sphere(.064*u,.045*u,.064*u,x,y+.15*u,z,m.red,g);
    p.cylinder(.016*u,.017*u,.045*u,x,y+.19*u,z,m.chrome,g,null,8);
  }
});
