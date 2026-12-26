// SPDX-License-Identifier: MIT
// Static glTF 2.0 geometry and linear PBR colours. No scene serialization or network access.
window.buildGLB = function buildGLB(root) {
  if (!root || !root.isObject3D) throw new TypeError('A Three.js object is required.');
  root.updateWorldMatrix(true, true);
  const doc = {asset:{version:'2.0', generator:'LumenScan'}, scene:0, scenes:[{nodes:[]}],
    nodes:[], meshes:[], materials:[], accessors:[], bufferViews:[], buffers:[]};
  const zeros = new Uint8Array(3), parts = [], geometryCache = new Map(), materialCache = new Map(), meshCache = new Map();
  let size = 0;
  function accessor(array, width, bounds) {
    const floats = array instanceof Float32Array;
    const view = doc.bufferViews.push({buffer:0, byteOffset:size, byteLength:array.byteLength, target:floats?34962:34963})-1;
    const pad = (-array.byteLength)&3;
    parts.push(array, zeros.subarray(0,pad));
    size += array.byteLength+pad;
    return doc.accessors.push({bufferView:view, componentType:floats?5126:(array instanceof Uint16Array?5123:5125),
      count:array.length/width, type:width===1?'SCALAR':'VEC'+width, ...bounds})-1;
  }
  const clamp = n => Math.max(0,Math.min(1,n));
  function geometry(g) {
    if (geometryCache.has(g)) return geometryCache.get(g);
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    const normal = n && n.count===p.count ? new Float32Array(p.count*3) : null;
    const cw = c && c.itemSize===4 ? 4:3, color = c && c.count===p.count ? new Float32Array(p.count*cw) : null;
    const pos = new Float32Array(p.count*3), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<p.count;i++) {
      const j=i*3;
      pos[j]=p.getX(i); pos[j+1]=p.getY(i); pos[j+2]=p.getZ(i);
      for(let k=0;k<3;k++) {
        const value=pos[j+k];
        if(!Number.isFinite(value)) throw new Error('Invalid position in '+g.type);
        min[k]=Math.min(min[k],value); max[k]=Math.max(max[k],value);
      }
      if (normal) {
        const x=n.getX(i),y=n.getY(i),z=n.getZ(i),length=Math.hypot(x,y,z);
        if(length>0 && Number.isFinite(length)) {normal[j]=x/length; normal[j+1]=y/length; normal[j+2]=z/length;}
        else normal[j+1]=1;
      }
      if(color) {
        const k=i*cw;
        color[k]=clamp(c.getX(i));color[k+1]=clamp(c.getY(i));color[k+2]=clamp(c.getZ(i));
        if(cw===4) color[k+3]=clamp(c.getW(i));
      }
    }
    const attrs={POSITION:accessor(pos,3,{min,max})};
    if(normal)attrs.NORMAL=accessor(normal,3);
    const out={attrs, color:color?accessor(color,cw):null, subsets:new Map()};
    geometryCache.set(g,out);
    return out;
  }
  function material(m,tint) {
    const alpha=clamp(m.opacity??1);
    const col=m.color ? m.color.toArray() : [1,1,1];
    const baseColorFactor=col.map((v,i)=>clamp(v*(tint?.[i]??1))).concat(alpha);
    const info={
      pbrMetallicRoughness:{baseColorFactor,metallicFactor:clamp(m.metalness??0),roughnessFactor:clamp(m.roughness??.6)},
      doubleSided:m.side!==0, alphaMode:alpha<1 || m.transparent?'BLEND':'OPAQUE'
    };
    if(m.emissive)info.emissiveFactor=m.emissive.toArray().map(v=>clamp(v*(m.emissiveIntensity??1)));
    const key=JSON.stringify(info);
    if(!materialCache.has(key))materialCache.set(key,doc.materials.push(info)-1);
    return materialCache.get(key);
  }
  function mesh(o,tint) {
    const g=o.geometry;
    if(!g?.attributes?.position?.count)return;
    const total=g.index?.count??g.attributes.position.count;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    const groups=Array.isArray(o.material)?g.groups:[{start:0,count:total,materialIndex:0}];
    const primitives=[];
    for(const range of groups){
      const m=mats[range.materialIndex??0];
      if(!m || !m.visible || m.opacity<=0) continue;
      const start=Math.max(0,range.start,g.drawRange.start);
      let count=Math.min(total,range.start+range.count,g.drawRange.start+g.drawRange.count)-start;
      count-=count%3;
      if(count<3) continue;
      const rec=geometry(g), attributes={...rec.attrs};
      if(m.vertexColors && rec.color!=null)attributes.COLOR_0=rec.color;
      const prim={attributes,material:material(m,tint)};
      if(g.index || start!==0 || count!==total) {
        const key=start+'-'+count;
        if(!rec.subsets.has(key)) {
          const indices=g.attributes.position.count<65536?new Uint16Array(count):new Uint32Array(count);
          for(let i=0;i<count;i++)indices[i]=g.index?g.index.getX(start+i):start+i;
          rec.subsets.set(key,accessor(indices,1));
        }
        prim.indices=rec.subsets.get(key);
      }
      primitives.push(prim);
    }
    if(!primitives.length)return;
    const key=JSON.stringify(primitives);
    if(!meshCache.has(key))meshCache.set(key,doc.meshes.push({primitives})-1);
    return meshCache.get(key);
  }
  // Retaining child transforms preserves nonuniform parent scales and nested rotations.
  function visit(o) {
    if(!o.visible || o.userData?.skipExport===true) return;
    const node={matrix:(o===root?o.matrixWorld:o.matrix).toArray()};
    if(o.name)node.name=o.name;
    const children=[];
    if(o.isInstancedMesh) {
      for(let i=0;i<o.count;i++) {
        const c=o.instanceColor;
        const id=mesh(o,c?[c.getX(i),c.getY(i),c.getZ(i)]:null);
        if(id!=null)children.push(doc.nodes.push({mesh:id,matrix:Array.from(o.instanceMatrix.array.subarray(i*16,i*16+16))})-1);
      }
    } else if(o.isMesh) node.mesh=mesh(o);
    for(const child of o.children) {
      const id=visit(child);
      if(id!=null)children.push(id);
    }
    if(children.length)node.children=children;
    if(children.length || node.mesh!=null)return doc.nodes.push(node)-1;
  }
  const first=visit(root);
  if(first==null)throw new Error('No visible geometry to export.');
  doc.scenes[0].nodes.push(first);
  doc.buffers.push({byteLength:size});
  const json=new TextEncoder().encode(JSON.stringify(doc)), pad=(-json.length)&3;
  const length=28+json.length+pad+size;
  if(length>0xffffffff)throw new Error('GLB exceeds 4 GB.');
  const header=new Uint32Array([0x46546c67,2,length,json.length+pad,0x4e4f534a]);
  const binary=new Uint32Array([size,0x004e4942]);
  return new Blob([header,json,new Uint8Array(pad).fill(32),binary,...parts],{type:'model/gltf-binary'});
};
