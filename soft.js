// SPDX-License-Identifier: MIT
// Orthographic software fallback. Vertex lighting uses a pair of studio-light
// lookup tables. Opaque triangles use scanline spans with a shared depth buffer.
window.makeSoft = function makeSoft(canvas) {
  const ctx = canvas.getContext('2d',{alpha:true});
  if(!ctx) throw new Error('2D canvas unavailable');
  const textures=new WeakMap(), light=new Float32Array(65536), shine=new Float32Array(65536);
  const sq=x=>x*x;
  for(let n=0;n<65536;n++){
    const x=((n&255)-127.5)/127.5,y=(127.5-(n>>8))/127.5,z=Math.sqrt(Math.max(0,1-x*x-y*y));
    const key=Math.max(0,.49*z-.52*x+.70*y),fill=Math.max(0,.71*x+.15*y+.52*z);
    const s=Math.max(0,-.34*x+.42*y+.84*z),t=Math.max(0,.73*x+.29*y+.615*z);
    light[n]=.59+.48*key+.22*fill+.09*y-.15*sq(1-z);
    shine[n]=.62*sq(1-z)+.81*Math.pow(s,25)+.68*Math.pow(t,36)+.38*sq(Math.max(0,1-9*Math.abs(x-.22*y+.74)));
  }
  let W,H,frame,pixels,depth,verts=new Float32Array(0),px,py,ox,oy,near,far;
  const srgb=c=>255*(c<.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055);
  function readMap(map) {
    if(!map?.image?.getContext)return null;
    let rec=textures.get(map);
    if(rec?.version===map.version)return rec;
    const img=map.image,w=img.width,h=img.height;
    try {
      const data=img.getContext('2d').getImageData(0,0,w,h).data;
      rec={data,w,h,version:map.version,flip:map.flipY};
      textures.set(map,rec);
    } catch {return null;}
    return rec;
  }
  // Positions are relative to pixel centres. Z is distance from the camera.
  function project(g,m,n,basic) {
    const p=g.attributes.position.array, normal=g.attributes.normal?.array;
    if(verts.length<p.length*2)verts=new Float32Array(p.length*2);
    let j=0;
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      verts[j++]=(m[0]*x+m[4]*y+m[8]*z+m[12])*px+ox;
      verts[j++]=(m[1]*x+m[5]*y+m[9]*z+m[13])*py+oy;
      verts[j++]=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
      if(basic||!normal){verts[j++]=1;verts[j++]=0;continue;}
      const a=normal[i],b=normal[i+1],c=normal[i+2];
      const u=n[0]*a+n[3]*b+n[6]*c,v=n[1]*a+n[4]*b+n[7]*c,w=n[2]*a+n[5]*b+n[8]*c;
      const r=(w<0?-127.49:127.49)/Math.sqrt(u*u+v*v+w*w+1e-14);
      const idx=((128-v*r|0)<<8)+(128+u*r|0);
      verts[j++]=light[idx];verts[j++]=shine[idx];
    }
  }
  function paint(g,mat,lo,hi,tint,ti,mirror) {
    if(!mat||mat.visible===false||mat.opacity<=0)return;
    const v=verts,idx=g.index?.array,uv=g.attributes.uv?.array,map=uv&&readMap(mat.map);
    const c=mat.color||{r:1,g:1,b:1},e=mat.emissive,ei=mat.emissiveIntensity??1;
    const r=srgb(c.r*(tint?tint[ti]:1)+(e?e.r*ei:0)),green=srgb(c.g*(tint?tint[ti+1]:1)+(e?e.g*ei:0)),b=srgb(c.b*(tint?tint[ti+2]:1)+(e?e.b*ei:0));
    const gloss=(mat.isMeshBasicMaterial?0:(19+100*(mat.metalness??.2))*(1-.73*(mat.roughness??.6)));
    const alpha=mat.transparent?mat.opacity:1, add=mat.blending===2;
    const two=mat.side===2,side=(mat.side===1?-1:1)*mirror;
    const slow=map||alpha<1||add, test=mat.depthTest!==false;
    for(let i=lo;i+2<hi;i+=3){
      let a=(idx?idx[i]:i)*5,d=(idx?idx[i+1]:i+1)*5,f=(idx?idx[i+2]:i+2)*5;
      if((!two||alpha<1)&&((v[d]-v[a])*(v[f+1]-v[a+1])-(v[f]-v[a])*(v[d+1]-v[a+1]))*side>=0)continue;
      if(v[a+1]>v[d+1]){let q=a;a=d;d=q;}
      if(v[d+1]>v[f+1]){let q=d;d=f;f=q;}
      if(v[a+1]>v[d+1]){let q=a;a=d;d=q;}
      const ax=v[a],ay=v[a+1],dx=v[d],dy=v[d+1],fx=v[f],fy=v[f+1];
      const first=Math.max(0,Math.ceil(ay)),last=Math.min(H,Math.ceil(fy));
      if(first>=last||Math.max(ax,dx,fx)<0||Math.min(ax,dx,fx)>=W)continue;
      const dx1=dx-ax,dy1=dy-ay,dx2=fx-ax,dy2=fy-ay,det=dx1*dy2-dx2*dy1;
      if(Math.abs(det)<1e-7)continue;
      const inv=1/det,sg=dx2/dy2,sa=dy1?dx1/dy1:0,sb=fy>dy?(fx-dx)/(fy-dy):0;
      const z0=v[a+2],z1=v[d+2]-z0,z2=v[f+2]-z0,zx=(dy2*z1-dy1*z2)*inv,zy=(dx1*z2-dx2*z1)*inv;
      const l0=v[a+3],l1=v[d+3]-l0,l2=v[f+3]-l0,lx=(dy2*l1-dy1*l2)*inv,ly=(dx1*l2-dx2*l1)*inv;
      const s0=v[a+4]*gloss,s1=v[d+4]*gloss-s0,s2=v[f+4]*gloss-s0,sx=(dy2*s1-dy1*s2)*inv,sy=(dx1*s2-dx2*s1)*inv;
      let u0=0,t0=0,ux=0,uy=0,tx=0,ty=0;
      if(map){
        const ia=2*a/5,id=2*d/5,j=2*f/5;
        u0=uv[ia]; t0=uv[ia+1];
        const u1=uv[id]-u0,u2=uv[j]-u0,t1=uv[id+1]-t0,t2=uv[j+1]-t0;
        ux=(dy2*u1-dy1*u2)*inv;uy=(dx1*u2-dx2*u1)*inv;
        tx=(dy2*t1-dy1*t2)*inv;ty=(dx1*t2-dx2*t1)*inv;
      }
      for(let y=first;y<last;y++){
        const p=y-ay,ex=ax+sg*p,other=y<dy?ax+sa*p:dx+(y-dy)*sb;
        const x=Math.max(0,Math.ceil(Math.min(ex,other))),end=Math.min(W,Math.ceil(Math.max(ex,other)));
        if(end<=x)continue;
        const q=x-ax;
        let z=z0+zx*q+zy*p,l=l0+lx*q+ly*p,s=s0+sx*q+sy*p;
        let k=y*W+x,stop=k+end-x;
        if(!slow){
          for(;k<stop;k++,z+=zx,l+=lx,s+=sx){
            if(z<near||z>=depth[k])continue;
            depth[k]=z;
            const off=k<<2;
            pixels[off]=r*l+s;pixels[off+1]=green*l+s;pixels[off+2]=b*l+s;pixels[off+3]=255;
          }
        }else{
          let u=u0+ux*q+uy*p,t=t0+tx*q+ty*p;
          for(;k<stop;k++,z+=zx,l+=lx,s+=sx,u+=ux,t+=tx){
            if(z<near||z>=far||(test&&z>=depth[k]))continue;
            let R=r*l+s,G=green*l+s,B=b*l+s,A=alpha;
            if(map){
              const ix=Math.min(map.w-1,Math.max(0,u*map.w|0)),iy=Math.min(map.h-1,Math.max(0,(map.flip?1-t:t)*map.h|0));
              const off=(iy*map.w+ix)*4;
              R*=map.data[off]/255;G*=map.data[off+1]/255;B*=map.data[off+2]/255;A*=map.data[off+3]/255;
              if(!A)continue;
            }
            if(mat.depthWrite!==false)depth[k]=z;
            const off=k<<2,old=pixels[off+3]/255,opacity=A+old*(1-A);
            const w=A/opacity,back=add?old/opacity:1-w;
            pixels[off]=R*w+pixels[off]*back;pixels[off+1]=G*w+pixels[off+1]*back;pixels[off+2]=B*w+pixels[off+2]*back;pixels[off+3]=opacity*255;
          }
        }
      }
    }
  }
  // Concavities and contact edges darken only for nearby occluders.
  // Opposing taps cancel slopes across flat surfaces viewed at an angle.
  function occlusion() {
    const step=Math.max(2,Math.min(9,Math.round(px*.05))), k=step*W;
    const end=W*H-2*k-2*step;
    const detail=px/step,outer=detail*.5;
    for(let i=2*k+2*step;i<end;i++){
      const z=depth[i];
      if(z>=far)continue;
      let shade=0;
      for(let a=0;a<6;a++){
        const d=a===0?step:a===1?k:a===2?k+step:a===3?k-step:a===4?2*k:2*step;
        let h=z-depth[i-d],j=z-depth[i+d];
        if(h<=0&&j<=0)continue;
        const scale=a>3?outer:detail;
        h*=scale;j*=scale;
        if(h>8||h<-8)h=0;
        if(j>8||j<-8)j=0;
        const diff=h+j-.52;
        if(diff>0)shade+=Math.min(1,diff*.85)*(1-.11*Math.max(h,j));
      }
      if(shade>.02){
        const w=1-shade*.061,o=i*4;
        pixels[o]*=w;pixels[o+1]*=w;pixels[o+2]*=w;
      }
    }
  }
  return function render(root,camera){
    if(!canvas.width||!canvas.height)return;
    if(W!==canvas.width||H!==canvas.height){
      W=canvas.width;H=canvas.height;frame=ctx.createImageData(W,H);pixels=frame.data;depth=new Float32Array(W*H);
    }
    const proj=camera.projectionMatrix.elements;
    px=W*proj[0]/2;py=-H*proj[5]/2;ox=(W*(1+proj[12])-1)/2;oy=(H*(1-proj[13])-1)/2;
    near=camera.near;far=camera.far;
    depth.fill(far);pixels.fill(0);
    root.updateWorldMatrix(true,true);
    const view=camera.matrixWorldInverse,base=view.clone(),mv=view.clone(),local=view.clone(),after=[];
    function draw(o){
      const g=o.geometry,m=o.material,inst=o.isInstancedMesh;
      const upper=Math.min(g.index?.count??g.attributes.position.count,g.drawRange.start+g.drawRange.count);
      base.multiplyMatrices(view,o.matrixWorld);
      for(let i=0;i<(inst?o.count:1);i++){
        if(inst){o.getMatrixAt(i,local);mv.multiplyMatrices(base,local);}else mv.copy(base);
        const mirror=mv.determinant()<0?-1:1;
        project(g,mv.elements,o.normalMatrix.getNormalMatrix(mv).elements,m.isMeshBasicMaterial);
        const tint=o.instanceColor?.array;
        if(Array.isArray(m)){
          for(const part of g.groups)paint(g,m[part.materialIndex],Math.max(part.start,g.drawRange.start),Math.min(upper,part.start+part.count),tint,i*3,mirror);
        }else paint(g,m,g.drawRange.start,upper,tint,i*3,mirror);
      }
    }
    function visit(o){
      if(!o.visible||o.userData?.skipSoft)return;
      if(o.isMesh&&o.geometry?.attributes?.position&&o.material){
        if(o.material.transparent||o.material.depthTest===false)after.push(o);
        else draw(o);
      }
      for(let i=0;i<o.children.length;i++)visit(o.children[i]);
    }
    visit(root);
    occlusion();
    after.sort((a,b)=>a.renderOrder-b.renderOrder).forEach(draw);
    ctx.putImageData(frame,0,0);
  };
};
