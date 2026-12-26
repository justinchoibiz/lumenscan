/*! liquidglass · src/math.ts (refraction functions, JS adaptation)
 * https://github.com/XFlexDev/liquidglass/tree/217a514f8a8a5db2a2750e67fdc58c4f6aace075
MIT License

Copyright (c) 2025 liquidglass contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(() => {
"use strict";
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function roundedRectSdf(x, y, width, height, radius) {
  const r = clamp(radius, 0, Math.min(width, height) / 2)
  const qx = Math.abs(x) - width / 2 + r
  const qy = Math.abs(y) - height / 2 + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function profileHeight(profile, t) {
  const v = clamp(t, 0, 1)
  const q = 1 - v
  const squircle = Math.pow(Math.max(0, 1 - Math.pow(q, 4)), 0.25)
  if(profile === 'circle') return Math.sqrt(Math.max(0, 1 - q * q))
  if(profile === 'lip') return clamp(squircle - 0.08 * Math.sin(Math.PI * v), 0, 1)
  return squircle
}

function profileDerivative(profile, t) {
  const step = 0.0005
  const lo = clamp(t - step, 0, 1)
  const hi = clamp(t + step, 0, 1)
  return hi === lo ? 0 :(profileHeight(profile, hi) - profileHeight(profile, lo)) /(hi - lo)
}

const mapCache = new Map()
const CACHE_LIMIT = 32

function cacheKey(g) {
  return [g.width, g.height, g.radius, g.bezel, g.thickness, g.ior, g.profile, g.dispersion].join(':')
}

function createDisplacementMap(geometry) {
  const key = cacheKey(geometry)
  const cached = mapCache.get(key)
  if(cached) {
    mapCache.delete(key)
    mapCache.set(key, cached)
    return cached
  }
  const { width, height } = geometry
  const minSize = Math.min(width, height)
  const radius = clamp(geometry.radius, 0, minSize / 2)
  const bezel = clamp(geometry.bezel, 1, minSize / 2)
  const maxD = Math.max(1, geometry.thickness * 0.75)
  const margin = Math.ceil(maxD) + 2
  const mapWidth = Math.max(1, Math.ceil(width + margin * 2))
  const mapHeight = Math.max(1, Math.ceil(height + margin * 2))
  const data = new Uint8ClampedArray(mapWidth * mapHeight * 4)
  const edge =(x, y)         => roundedRectSdf(x, y, width, height, radius)

  for(let py = 0; py < mapHeight; py++) {
    for(let px = 0; px < mapWidth; px++) {
      const x = px + 0.5 - margin - width / 2
      const y = py + 0.5 - margin - height / 2
      const distance = -edge(x, y)
      let dx = 0
      let dy = 0
      if(distance > 0 && distance < bezel) {
        const t = distance / bezel
        const slope =(geometry.thickness * profileDerivative(geometry.profile, t)) / bezel
        const theta1 = Math.atan(slope)
        const theta2 = Math.asin(clamp(Math.sin(theta1) / Math.max(1, geometry.ior), -1, 1))
        const heightAtT = geometry.thickness * profileHeight(geometry.profile, t)
        const magnitude = clamp(heightAtT * Math.tan(theta1 - theta2), 0, maxD)
        const epsilon = 0.5
        const gx =(edge(x + epsilon, y) - edge(x - epsilon, y)) /(epsilon * 2)
        const gy =(edge(x, y + epsilon) - edge(x, y - epsilon)) /(epsilon * 2)
        const norm = Math.hypot(gx, gy) || 1
        dx =(-gx / norm) * magnitude
        dy =(-gy / norm) * magnitude
      }
      const idx =(py * mapWidth + px) * 4
      data[idx] = Math.round(clamp(0.5 + dx /(2 * maxD), 0, 1) * 255)
      data[idx + 1] = Math.round(clamp(0.5 + dy /(2 * maxD), 0, 1) * 255)
      data[idx + 2] = data[idx + 1]
      data[idx + 3] = 255
    }
  }
  const result = { width: mapWidth, height: mapHeight, margin, maxD, data }
  mapCache.set(key, result)
  if(mapCache.size > CACHE_LIMIT) mapCache.delete(mapCache.keys().next().value)
  return result
}


// Local compositor. The backdrop and the live scene are sampled before labels,
// so glyphs, spectra and analytical data never enter the refraction pass.
const sky = document.getElementById('sky'), studio = document.getElementById('studio');
const nav = document.querySelector('.nav');
const reduce = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
const layers = new WeakMap();
const buffer = document.createElement('canvas');
const ctx = buffer.getContext('2d', {willReadFrequently:true});
let lastScene = '', lastHeader = '';
function background(canvas, width, height, header) {
  const d = Math.min(2, devicePixelRatio || 1);
  canvas.width=Math.round(width*d); canvas.height=Math.round(height*d);
  const c=canvas.getContext('2d');
  c.setTransform(d,0,0,d,0,0);
  const wash = c.createLinearGradient(0,0,width,height*.36);
  const stops = header ? ['#e8f1ff','#c7e7ff','#d9d9ff','#f3eaff'] :
    ['#d4e7ff','#f1f7ff','#eff2ff','#d9def9'];
  stops.forEach((color,i)=>wash.addColorStop(i/3,color));
  c.fillStyle=wash;c.fillRect(0,0,width,height);
  // Curved bands with a narrow bright edge make displacement legible at rest.
  const arc=(x,y,rx,ry,rot,stops)=>{
    c.save();c.translate(width*x,height*y);c.rotate(rot);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    for(const [p,col] of stops)g.addColorStop(p,col);
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  };
  const wave=[[0,'#6ab6ff00'],[.76,'#60abff1c'],[.92,'#52a4ff60'],[.98,'#3788ff8a'],[.996,'#9bd8ffb0'],[.997,'#ffffffef'],[1,'#ffffff00']];
  const lilac=[[0,'#ffffff00'],[.74,'#a796fc00'],[.96,'#a58cf96b'],[.992,'#8a91f683'],[.996,'#eeebffee'],[1,'#ffffff00']];
  if(header){
    const compact=nav.offsetHeight>110, band=Math.max(330,Math.min(950,width*.72));
    arc(.18,compact?-.4:-.46,band*.60,height*1.10,-.18,wave);
    arc(.76,compact?1.65:1.52,band*.64,height*1.40,-.28,lilac);
    arc(.97,-.42,band*.38,height*.75,.32,wave);
    arc(.38,.15,band*.5,height*.86,-.12,[[0,'#ffffff95'],[.96,'#ffffff16'],[.997,'#ffffffae'],[1,'#ffffff00']]);
    // Fade into the workspace below the navigation strip.
    const fade=c.createLinearGradient(0,height-95,0,height);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    c.globalCompositeOperation='destination-out';c.fillStyle=fade;c.fillRect(0,0,width,height)
  }else{
    const r=Math.min(560,width*.62);
    c.globalAlpha=.76;
    arc(-.045,-.04,r*.66,Math.min(215,height*.35),-.64,wave);
    arc(1.07,-.03,r*.70,Math.min(210,height*.31),.73,lilac);
    arc(1.075,1.02,r*.72,Math.min(240,height*.31),-.78,wave);
    c.globalAlpha=1;
    arc(.5,.43,width*.65,height*.70,0,[[0,'#ffffff'],[.43,'#ffffffde'],[.73,'#ffffff47'],[1,'#ffffff00']]);
    const floor=c.createLinearGradient(0,.48*height,0,height);
    floor.addColorStop(0,'#c6cfe400');floor.addColorStop(1,'#b7c4e353');c.fillStyle=floor;c.fillRect(0,0,width,height)
  }
}
function paint(el, base, rect, scene) {
  let out=layers.get(el);
  if(!out){
    const surface=document.createElement('canvas');
    surface.className='optic'; surface.setAttribute('aria-hidden','true');
    el.append(surface); el.classList.add('lens');
    out=surface.getContext('2d'); layers.set(el,out)
  }
  const b=el.getBoundingClientRect(), x=b.left-rect.left,y=b.top-rect.top;
  if(b.width<2||b.height<2)return;
  const d=scene?1.25:1.75, w=Math.round(b.width*d), h=Math.round(b.height*d);
  if(out.canvas.width!==w||out.canvas.height!==h){out.canvas.width=w;out.canvas.height=h}
  const isLabel=el.matches('.pin,.key'), edge=isLabel ? .30 : .38;
  const optics=createDisplacementMap({width:w,height:h,radius:h/2,bezel:h*edge,thickness:h*.66,ior:1.52,profile:'circle',dispersion:0});
  const {data:uv,margin:m,width:sw,height:sh,maxD}=optics;
  if(buffer.width<sw)buffer.width=sw+32;
  if(buffer.height<sh)buffer.height=sh+16;
  // Crop in viewport coordinates. Sample only the areas covered by controls.
  const sample=src=>{
    const dx=src.width/rect.width, dy=src.height/rect.height;
    ctx.drawImage(src,(x-m/d)*dx,(y-m/d)*dy,sw*dx/d,sh*dy/d,0,0,sw,sh)
  };
  ctx.clearRect(0,0,sw,sh);
  sample(base); if(scene)sample(scene);
  const src=ctx.getImageData(0,0,sw,sh).data;
  const result=out.createImageData(w,h), dst=result.data;
  // Displacement vectors encode Snell refraction. Subpixel bilinear filtering
  // plus edge-dependent frosting keeps the middle clear enough for text.
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const p=4*((j+m)*sw+i+m);
    const dx=(uv[p]-128)*maxD/127,dy=(uv[p+1]-128)*maxD/127;
    const sx=i+m+dx,sy=j+m+dy,l=sx|0,t=sy|0,fx=sx-l,fy=sy-t;
    const a=(sw*t+l)*4,bb=a+4*sw;
    const bend=Math.min(1,(Math.abs(dx)+Math.abs(dy))/maxD);
    const tint=(isLabel ? .79 : scene ? .60 : .44)*(1-.98*bend);
    const light=(-dx+dy)*.75;
    for(let ch=0;ch<3;ch++){
      const top=src[a+ch]*(1-fx)+src[a+ch+4]*fx,bottom=src[bb+ch]*(1-fx)+src[bb+ch+4]*fx;
      const value=top*(1-fy)+bottom*fy;
      dst[k+ch]=(value-10*bend)*(1-tint)+255*tint+light
    }
    dst[k+3]=255
  }
  out.putImageData(result,0,0);
}
function header(){
  const h=nav.offsetHeight+95;
  sky.style.height=h+'px';
  const rect=sky.getBoundingClientRect(),key=[rect.width,h,devicePixelRatio].join('/');
  if(!rect.width)return;
  if(key!==lastHeader){background(sky,rect.width,h,true);lastHeader=key}
  if(!reduce.matches)for(const el of nav.querySelectorAll('.toolbar,#reset,#export'))paint(el,sky,rect)
}
window.benchGlass=canvas=>{
  const rect=canvas.getBoundingClientRect(),key=[rect.width,rect.height,devicePixelRatio].join('/');
  if(rect.width<2||rect.height<2)return;
  if(key!==lastScene){background(studio,rect.width,rect.height,false);lastScene=key}
  if(reduce.matches)return;
  for(const el of document.querySelectorAll('#views,.tools,.zoom,.key,.pin')){
    if(el.style.visibility!=='hidden'&&!el.closest('.invisible'))paint(el,studio,rect,canvas)
  }
};
const watch=new ResizeObserver(header);
watch.observe(nav);watch.observe(document.documentElement);watch.observe(nav.querySelector('.toolbar'));
document.fonts.ready.then(header);
reduce.addEventListener?.('change',()=>{header();window.refreshBenchGlass?.()});
})();
