/** Local-only STL / OBJ / 3MF geometry reader. No network or external libraries. */
const utf8 = new TextDecoder('utf-8');
const MM_UNITS = {micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000};
function extension(name) {return (name.split('.').pop() || '').toLowerCase();}
function error(message) {throw new Error(message);}
function v3(a,b,c) {return [Number(a)||0,Number(b)||0,Number(c)||0];}
function normalizePath(s) {const parts=[]; for (const p of String(s||'').replaceAll('\\','/').split('/')) {if (!p||p==='.') continue;if(p==='..')parts.pop();else parts.push(p);}return parts.join('/');}
function parentPath(p){return p.slice(0,p.lastIndexOf('/')+1);}
export async function analyzeModel(file) {
 if (!file) error('Choose an STL, OBJ or 3MF file.');
 if (file.size > 60*1024*1024) error('The file is over 60 MB. Please use a smaller model.');
 const ext=extension(file.name); let tris=[];
 if(ext==='stl')tris=readSTL(await file.arrayBuffer());
 else if(ext==='obj')tris=readOBJ(await file.text());
 else if(ext==='3mf')tris=await read3MF(await file.arrayBuffer());
 else error('Unsupported file. Upload .stl, .obj or .3mf.');
 if(tris.length<9) error('This file does not contain any printable triangles.');
 return summarize(tris,file);
}
function readSTL(arrayBuffer) {
 const bytes=new Uint8Array(arrayBuffer),view=new DataView(arrayBuffer);
 if(bytes.length>=84 && view.getUint32(80,true)*50+84===bytes.length){
  const count=view.getUint32(80,true);if(count>1500000)error('This STL has too many triangles for an in-browser preview.');
  const tris=new Float32Array(count*9);
  for(let i=0;i<count;i++) {const start=84+i*50;for(let v=0;v<9;v++)tris[i*9+v]=view.getFloat32(start+12+v*4,true);}
  return tris;
 }
 const text=utf8.decode(bytes), vertices=[], re=/\bvertex\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)/g;
 let match;while((match=re.exec(text))!==null){vertices.push(+match[1],+match[2],+match[3]);if(vertices.length>1500000*9)error('Too many STL facets.');}
 if(vertices.length===0)error('STL geometry was not found or binary STL data is malformed.');
 return new Float32Array(vertices);
}
function readOBJ(text) {
 const verts=[],tris=[];const lines=text.split(/\r?\n/);
 for(const line of lines){const s=line.trim();if(s.startsWith('v ')) {const a=s.split(/\s+/);if(a.length>=4)verts.push(v3(a[1],a[2],a[3]));}
 else if(s.startsWith('f ')){const tokens=s.slice(2).trim().split(/\s+/);if(tokens.length<3)continue;const ids=tokens.map(tok=>{const n=Number(tok.split('/')[0]);return n>0?n-1:verts.length+n;});for(let i=1;i+1<ids.length;i++){const v0=verts[ids[0]],v1=verts[ids[i]],v2=verts[ids[i+1]];if(v0&&v1&&v2)tris.push(...v0,...v1,...v2);}if(tris.length>1500000*9)error('Too many OBJ facets.');}}
 return new Float32Array(tris);
}
async function unzip3MF(buffer) {
 const d=new DataView(buffer), bytes=new Uint8Array(buffer);let eocd=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(d.getUint32(i,true)===0x06054b50){eocd=i;break;}}
 if(eocd<0)error('Could not read the ZIP structure inside this 3MF.');
 const total=d.getUint16(eocd+10,true), start=d.getUint32(eocd+16,true);let off=start;const out=new Map();
 if(total>5000)error('The 3MF archive has too many entries.');
 for(let i=0;i<total;i++){
  if(off+46>bytes.length||d.getUint32(off,true)!==0x02014b50)error('The 3MF directory is malformed.');
  const method=d.getUint16(off+10,true),compSize=d.getUint32(off+20,true),rawSize=d.getUint32(off+24,true),nameLength=d.getUint16(off+28,true),extraLength=d.getUint16(off+30,true),commentLength=d.getUint16(off+32,true),localOff=d.getUint32(off+42,true);
  const path=normalizePath(utf8.decode(bytes.slice(off+46,off+46+nameLength)));off+=46+nameLength+extraLength+commentLength;
  if(!path.toLowerCase().endsWith('.model'))continue;
  if(rawSize>120*1024*1024)error('3MF geometry is too large to load safely.');
  if(localOff+30>bytes.length||d.getUint32(localOff,true)!==0x04034b50)error('The 3MF data entry is malformed.');
  const offset=localOff+30+d.getUint16(localOff+26,true)+d.getUint16(localOff+28,true);
  if(offset+compSize>bytes.length)error('Truncated model entry in 3MF.');
  let unpacked;
  if(method===0)unpacked=bytes.slice(offset,offset+compSize);
  else if(method===8){
   if(typeof DecompressionStream==='undefined')error('3MF support requires a modern browser with ZIP decompression (Chrome/Edge recommended).');
   try{const ds=new DecompressionStream('deflate-raw');const stream=new Blob([bytes.slice(offset,offset+compSize)]).stream().pipeThrough(ds);unpacked=new Uint8Array(await new Response(stream).arrayBuffer());}
   catch{error('Could not decompress this 3MF. Open in an up-to-date Chrome or Edge browser.');}
  } else error('Unsupported compression in 3MF archive.');
  if(unpacked.byteLength>120*1024*1024)error('3MF model exceeds the safe size limit.');
  out.set(path,utf8.decode(unpacked));
 }
 if(!out.size)error('No .model XML was found inside this 3MF.');
 return out;
}
function getByTag(el,name){return Array.from(el.getElementsByTagNameNS('*',name));}
function attribute(el,local){for(const a of el.attributes||[]){if(a.localName===local)return a.value;}return '';}
function transform(input, matrix){if(!matrix)return input;const [x,y,z]=input;return [x*matrix[0]+y*matrix[3]+z*matrix[6]+matrix[9],x*matrix[1]+y*matrix[4]+z*matrix[7]+matrix[10],x*matrix[2]+y*matrix[5]+z*matrix[8]+matrix[11]];}
const IDENTITY=[1,0,0,0,1,0,0,0,1,0,0,0];
function compose(parent,child){const p0=transform([0,0,0],parent);const c0=transform([0,0,0],child);const out=[];for(const axis of [[1,0,0],[0,1,0],[0,0,1]]){const v=transform(transform(axis,child),parent);out.push(v[0]-(c0[0]*parent[0]+c0[1]*parent[3]+c0[2]*parent[6]+parent[9]),v[1]-(c0[0]*parent[1]+c0[1]*parent[4]+c0[2]*parent[7]+parent[10]),v[2]-(c0[0]*parent[2]+c0[1]*parent[5]+c0[2]*parent[8]+parent[11]));}
 // x basis, y basis, z basis, then origin: arrays already in 3MF column-vector ordering
 return [...out,...transform(c0,parent)];
}
function parseTransform(value){const parts=String(value||'').split(/\s+/).map(Number);return parts.length===12&&parts.every(Number.isFinite)?parts:IDENTITY;}
async function read3MF(buffer){
 const data=await unzip3MF(buffer), docByPath=new Map(), parser=new DOMParser();
 for(const [path,xml] of data){const doc=parser.parseFromString(xml,'text/xml');if(doc.querySelector('parsererror'))error(`Invalid 3MF XML: ${path}`);docByPath.set(path,doc);}
 const root=docByPath.get('3D/3dmodel.model')||docByPath.values().next().value;
 const rootPath=Array.from(docByPath.keys()).find(p=>docByPath.get(p)===root);
 const triangles=[], limit=1500000*9;
 function walk(path,id,matrix,depth){
  if(depth>15)error('Too many nested 3MF components.');
  const doc=docByPath.get(path);if(!doc)error(`3MF component is missing: ${path}`);
  const obj=getByTag(doc,'object').find(o=>o.getAttribute('id')===String(id));if(!obj)error(`3MF object ${id} is missing.`);
  const unit=MM_UNITS[doc.documentElement.getAttribute('unit')||'millimeter']||1;
  const mesh=getByTag(obj,'mesh')[0];
  if(mesh){const rawVerts=getByTag(mesh,'vertex').map(v=>v3(v.getAttribute('x'),v.getAttribute('y'),v.getAttribute('z')));
   const verts=rawVerts.map(v=>transform(v.map(x=>x*unit),matrix));
   for(const t of getByTag(mesh,'triangle')){const a=verts[+t.getAttribute('v1')],b=verts[+t.getAttribute('v2')],c=verts[+t.getAttribute('v3')];if(a&&b&&c)triangles.push(...a,...b,...c);if(triangles.length>limit)error('This 3MF has too many facets.');}
  }
  const components=getByTag(obj,'components')[0];if(components)for(const c of getByTag(components,'component')){
   const subPath=attribute(c,'path');const target=subPath?normalizePath(subPath.startsWith('/')?subPath:parentPath(path)+subPath):path;
   const next=compose(matrix,parseTransform(c.getAttribute('transform')));walk(target,c.getAttribute('objectid'),next,depth+1);
  }
 }
 const builds=getByTag(root,'build')[0],items=builds?getByTag(builds,'item'):[];
 if(items.length){for(const item of items){if(item.getAttribute('printable')==='0')continue;walk(rootPath,item.getAttribute('objectid'),parseTransform(item.getAttribute('transform')),0);}}
 else {const first=getByTag(root,'object')[0];if(first)walk(rootPath,first.getAttribute('id'),IDENTITY,0);}
 return new Float32Array(triangles);
}
function summarize(tris,file){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let surfaceArea=0,signedVolume=0,downwardArea=0;
 for(let i=0;i<tris.length;i+=9){const ax=tris[i],ay=tris[i+1],az=tris[i+2],bx=tris[i+3],by=tris[i+4],bz=tris[i+5],cx=tris[i+6],cy=tris[i+7],cz=tris[i+8];
  for(let j=0;j<9;j+=3)for(let a=0;a<3;a++){const v=tris[i+j+a];if(!Number.isFinite(v))error('Non-finite vertex coordinate found in the model.');min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);}
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area=.5*Math.hypot(nx,ny,nz);surfaceArea+=area;
  signedVolume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
  if(nz<-.6*Math.hypot(nx,ny,nz) && Math.min(az,bz,cz)>min[2]+1)downwardArea+=area;
 }
 const size=max.map((v,i)=>v-min[i]),center=min.map((v,i)=>(v+max[i])/2),n=tris.length/9;
 return {name:file.name,bytes:file.size,extension:extension(file.name),triangles:tris,count:n,min,max,size,center,area:surfaceArea,volume:Math.abs(signedVolume),downwardArea};
}
export class ModelViewer {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.model=null;this.angle=-.58;this.tilt=.55;this.zoom=1;this.dragging=false;this.lastX=0;this.lastY=0;
  canvas.addEventListener('pointerdown',e=>{this.dragging=true;this.lastX=e.clientX;this.lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointerup',()=>this.dragging=false);canvas.addEventListener('pointercancel',()=>this.dragging=false);
  canvas.addEventListener('pointermove',e=>{if(!this.dragging)return;this.angle+=(e.clientX-this.lastX)*.011;this.tilt=Math.max(.15,Math.min(1.34,this.tilt+(e.clientY-this.lastY)*.009));this.lastX=e.clientX;this.lastY=e.clientY;this.render();});
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(.35,Math.min(4,this.zoom*(e.deltaY>0?.88:1.12)));this.render();},{passive:false});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>this.render()).observe(canvas);
 }
 show(model){this.model=model;this.zoom=1;this.angle=-.58;this.tilt=.55;this.render();}
 render(){const canvas=this.canvas,ctx=this.ctx,w=Math.max(300,canvas.clientWidth),h=Math.max(200,canvas.clientHeight),dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);if(!this.model)return;
  const model=this.model,side=Math.max(...model.size,1),scale=Math.min(w*.75,h*.72)/side*this.zoom,ca=Math.cos(this.angle),sa=Math.sin(this.angle),ct=Math.cos(this.tilt),st=Math.sin(this.tilt),[cx,cy,cz]=model.center;
  const project=(x,y,z)=>{x-=cx;y-=cy;z-=cz;const horizontal=x*ca-y*sa,depth=x*sa+y*ca;return [w/2+horizontal*scale,h/2-(z*ct-depth*st)*scale,z*st+depth*ct];};
  ctx.lineWidth=.7;ctx.strokeStyle='#30626b66';const floor=model.min[2];const step=side/10;
  for(let i=-6;i<=6;i++){const a=project(cx+i*step,cy-6*step,floor),b=project(cx+i*step,cy+6*step,floor),c=project(cx-6*step,cy+i*step,floor),d=project(cx+6*step,cy+i*step,floor);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.moveTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.stroke();}
  const tri=model.triangles,count=model.count,stride=Math.max(1,Math.ceil(count/12000)),faces=[];
  for(let i=0;i<count;i+=stride){const p=i*9;const a=project(tri[p],tri[p+1],tri[p+2]),b=project(tri[p+3],tri[p+4],tri[p+5]),c=project(tri[p+6],tri[p+7],tri[p+8]);const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(cross)<.1)continue;const ux=tri[p+3]-tri[p],uy=tri[p+4]-tri[p+1],uz=tri[p+5]-tri[p+2],vx=tri[p+6]-tri[p],vy=tri[p+7]-tri[p+1],vz=tri[p+8]-tri[p+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const norm=Math.hypot(nx,ny,nz)||1,lighting=Math.max(.12,Math.min(1,(nx*.15-ny*.45+nz*.8)/norm*.62+.47));faces.push({a,b,c,depth:(a[2]+b[2]+c[2])/3,shade:Math.round(lighting*12)});}
  faces.sort((a,b)=>a.depth-b.depth);
  for(const face of faces){const shade=face.shade,r=Math.round(23+shade*3.8),g=Math.round(94+shade*8.7),b=Math.round(105+shade*8.6);ctx.fillStyle=`rgb(${r},${g},${b})`;ctx.strokeStyle=`rgba(8,37,44,.13)`;ctx.beginPath();ctx.moveTo(face.a[0],face.a[1]);ctx.lineTo(face.b[0],face.b[1]);ctx.lineTo(face.c[0],face.c[1]);ctx.closePath();ctx.fill();if(stride>2)ctx.stroke();}
 }
}
