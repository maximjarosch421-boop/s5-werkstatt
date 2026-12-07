import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VER=new URLSearchParams(location.search).get('v')||'';
$('lp').textContent='Baue Garage und Roller';

// ================= Renderer =================
const QUAL=[{n:'Minimal',pr:.7,ao:false,bloom:false,sh:512,msaa:0,trees:1500,grass:4000,tsh:false},{n:'Schnell',pr:.9,ao:false,bloom:false,sh:1024,msaa:2,trees:2500,grass:9000,tsh:true},{n:'Hoch',pr:1.25,ao:true,bloom:true,sh:2048,msaa:4,trees:5000,grass:22000,tsh:true},{n:'Ultra',pr:2,ao:true,bloom:true,sh:4096,msaa:4,trees:9000,grass:45000,tsh:true}];
let qi=1;try{const q=localStorage.getItem('s5q2');if(q!==null)qi=+q}catch(e){}
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
const prOf=()=>QUAL[qi].pr<1?QUAL[qi].pr:Math.min(devicePixelRatio,QUAL[qi].pr);
renderer.setPixelRatio(prOf());renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('view').appendChild(renderer.domElement);
RectAreaLightUniformsLib.init();
const scene=new THREE.Scene();scene.background=new THREE.Color(0x0c0d0f);
const camera=new THREE.PerspectiveCamera(35,innerWidth/innerHeight,.03,80);
const HOMEPOS=new THREE.Vector3(1.9,1.3,2.6),HOMETGT=new THREE.Vector3(0,.5,0);
camera.position.copy(HOMEPOS);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.copy(HOMETGT);controls.enableDamping=true;controls.minDistance=.35;controls.maxDistance=6;controls.maxPolarAngle=1.53;controls.zoomSpeed=.7;
const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.5;

// ---- Post-Processing ----
const GradeShader={uniforms:{tDiffuse:{value:null},uTime:{value:0},uVig:{value:.85},uSpeed:{value:0}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform float uTime;uniform float uVig;uniform float uSpeed;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 d0=vUv-.5;float r0=dot(d0,d0);vec2 uv=.5+d0*(1.+uSpeed*.22*r0)/(1.+uSpeed*.055);vec2 d=uv-.5;float r2=dot(d,d);vec2 o=d*r2*(.012+uSpeed*.03);vec3 c=vec3(0.);
 float bl=uSpeed*.045*smoothstep(.02,.25,r2);for(int i=0;i<8;i++){float k=float(i)/7.;vec2 u=.5+d*(1.-bl*k);c.r+=texture2D(tDiffuse,u+o).r;c.g+=texture2D(tDiffuse,u).g;c.b+=texture2D(tDiffuse,u-o).b;}c/=8.;
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.1);
 c=mix(c,c*vec3(1.04,1.0,.94),smoothstep(.2,.9,l));c=mix(c,c*vec3(.94,1.0,1.06),1.-smoothstep(.0,.35,l));
 c*=1.-r2*uVig;c+=(h(vUv*1000.+fract(uTime)*37.)-.5)*.022;gl_FragColor=vec4(c,1.);}`};
const rt=new THREE.WebGLRenderTarget(innerWidth*prOf(),innerHeight*prOf(),{type:THREE.HalfFloatType,samples:QUAL[qi].msaa});
const composer=new EffectComposer(renderer,rt);composer.setPixelRatio(prOf());composer.setSize(innerWidth,innerHeight);
const renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);
let aoPass=null;
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.32,.55,.9);
const outPass=new OutputPass(),grade=new ShaderPass(GradeShader);
async function setupAO(){try{const {GTAOPass}=await import('three/addons/postprocessing/GTAOPass.js');aoPass=new GTAOPass(scene,camera,innerWidth,innerHeight);aoPass.blendIntensity=.9;
 try{aoPass.updateGtaoMaterial({radius:.2,distanceExponent:1.4,thickness:1,scale:1,samples:16});aoPass.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:16})}catch(e){}
 composer.insertPass(aoPass,1);aoPass.enabled=QUAL[qi].ao}catch(e){console.warn('AO',e)}}
composer.addPass(bloom);composer.addPass(outPass);composer.addPass(grade);
setupAO();
function applyQuality(){for(const t of [composer.renderTarget1,composer.renderTarget2]){if(t.samples!==QUAL[qi].msaa){t.samples=QUAL[qi].msaa;t.dispose()}}renderer.setPixelRatio(prOf());composer.setPixelRatio(prOf());composer.setSize(innerWidth,innerHeight);if(aoPass)aoPass.enabled=QUAL[qi].ao;bloom.enabled=QUAL[qi].bloom;$('qual').textContent='Grafik: '+QUAL[qi].n;try{localStorage.setItem('s5q2',qi)}catch(e){}if(APP.onQuality)APP.onQuality(QUAL[qi])}
let aoFail=false;
function render(sc,cam){renderPass.scene=sc;renderPass.camera=cam;if(aoPass){aoPass.scene=sc;aoPass.camera=cam}
 if(!aoFail){try{composer.render();return}catch(e){aoFail=true;console.warn(e)}}renderer.render(sc,cam)}

// ================= Texturen =================
function cv(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
function noise(g,w,h,amp){const d=g.getImageData(0,0,w,h),a=d.data;for(let i=0;i<a.length;i+=4){const n=(Math.random()-.5)*amp;a[i]+=n;a[i+1]+=n;a[i+2]+=n}g.putImageData(d,0,0)}
function blobs(g,s,n,cols,rmin,rmax,amax){for(let i=0;i<n;i++){const x=Math.random()*s,y=Math.random()*s,r=rmin+Math.random()*(rmax-rmin),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${cols[i%cols.length]},${Math.random()*amax})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}}
function tex(c,rep,srgb=true){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function normalFrom(src,str,rep){const w=src.width,h=src.height,d=src.getContext('2d').getImageData(0,0,w,h).data,[c,g]=cv(w,h),o=g.createImageData(w,h),q=o.data;
 const H=(x,y)=>d[(((y+h)%h)*w+((x+w)%w))*4];for(let y=0;y<h;y++)for(let x=0;x<w;x++){let nx=(H(x-1,y)-H(x+1,y))*str/255,ny=(H(x,y-1)-H(x,y+1))*str/255,l=Math.hypot(nx,ny,1),i=(y*w+x)*4;q[i]=(nx/l*.5+.5)*255;q[i+1]=(ny/l*.5+.5)*255;q[i+2]=(1/l*.5+.5)*255;q[i+3]=255}
 g.putImageData(o,0,0);return tex(c,rep,false)}
function concrete(){const s=1024,[c,g]=cv(s),[r,rg]=cv(s);g.fillStyle='#7f7d79';g.fillRect(0,0,s,s);blobs(g,s,320,['40,37,33','205,202,195','90,84,74'],30,160,.09);
 for(let i=0;i<16;i++){const x=Math.random()*s,y=Math.random()*s,rr=20+Math.random()*80,gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,'rgba(15,13,11,.4)');gr.addColorStop(1,'rgba(15,13,11,0)');g.fillStyle=gr;g.beginPath();g.ellipse(x,y,rr,rr*.6,Math.random()*3,0,7);g.fill()}
 noise(g,s,s,22);g.strokeStyle='rgba(28,26,23,.6)';g.lineWidth=3;g.beginPath();g.moveTo(0,s/2);g.lineTo(s,s/2);g.moveTo(s/2,0);g.lineTo(s/2,s);g.stroke();
 rg.fillStyle='#b8b8b8';rg.fillRect(0,0,s,s);blobs(rg,s,220,['90,90,90','245,245,245'],30,140,.45);noise(rg,s,s,40);
 const [hc,hg]=cv(512);hg.fillStyle='#808080';hg.fillRect(0,0,512,512);noise(hg,512,512,70);blobs(hg,512,80,['60,60,60','200,200,200'],8,40,.5);
 return [tex(c,[3,3]),tex(r,[3,3],false),normalFrom(hc,1.6,[6,6])]}
function blocks(){const s=1024,[c,g]=cv(s),[h,hg]=cv(512);g.fillStyle='#b9b6ae';g.fillRect(0,0,s,s);blobs(g,s,150,['150,146,138','215,212,205'],40,180,.25);noise(g,s,s,14);
 hg.fillStyle='#bbb';hg.fillRect(0,0,512,512);noise(hg,512,512,40);
 for(const [G,S,lw,col] of [[g,s,5,'rgba(95,92,86,.7)'],[hg,512,4,'#222']]){G.strokeStyle=col;G.lineWidth=lw;for(let y=0;y<=S;y+=S/6){G.beginPath();G.moveTo(0,y);G.lineTo(S,y);G.stroke();const row=Math.round(y/(S/6));for(let x=(row%2)*S/6;x<S;x+=S/3){G.beginPath();G.moveTo(x,y);G.lineTo(x,y+S/6);G.stroke()}}}
 return [tex(c,[3,1.6]),normalFrom(h,2.5,[3,1.6])]}
function wood(){const [c,g]=cv(512);g.fillStyle='#8a5e38';g.fillRect(0,0,512,512);for(let i=0;i<220;i++){g.strokeStyle=`rgba(${Math.random()<.5?'60,38,20':'170,120,78'},${Math.random()*.25})`;g.lineWidth=1+Math.random()*3;g.beginPath();const y=Math.random()*512;g.moveTo(0,y);g.bezierCurveTo(170,y+Math.random()*12-6,340,y+Math.random()*12-6,512,y);g.stroke()}noise(g,512,512,16);return tex(c)}
function grain(base,amp,rep){const [c,g]=cv(512);g.fillStyle=base;g.fillRect(0,0,512,512);const d=g.getImageData(0,0,512,512),a=d.data;for(let i=0;i<a.length;i+=4){const n=Math.random()<.3?Math.random()*amp:Math.random()*amp*.25;a[i]+=n;a[i+1]+=n;a[i+2]+=n}g.putImageData(d,0,0);return [tex(c,rep),normalFrom(c,3,rep)]}
function pegboard(){const [c,g]=cv(1024,512);g.fillStyle='#6b5a43';g.fillRect(0,0,1024,512);noise(g,1024,512,12);g.fillStyle='#1c1813';for(let x=16;x<1024;x+=32)for(let y=16;y<512;y+=32){g.beginPath();g.arc(x,y,4,0,7);g.fill()}return tex(c)}
function carbon(){const [c,g]=cv(256);for(let y=0;y<256;y+=16)for(let x=0;x<256;x+=16){const o=((x+y)/16)%2;const gr=g.createLinearGradient(x,y,o?x+16:x,o?y:y+16);gr.addColorStop(0,'#0b0b0c');gr.addColorStop(.5,'#2a2b2e');gr.addColorStop(1,'#0b0b0c');g.fillStyle=gr;g.fillRect(x,y,16,16)}return tex(c,[6,2])}
function corrugated(){const [c,g]=cv(512);for(let x=0;x<512;x++){const v=128+Math.sin(x/512*Math.PI*2*24)*110;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(x,0,1,512)}return normalFrom(c,3,[4,1])}
function label(txt,sub,w=512,h=96,col='#fff'){const [c,g]=cv(w,h);g.fillStyle=col;g.font=`italic 700 ${h*.72}px Outfit,sans-serif`;g.textBaseline='middle';g.fillText(txt,6,h/2);if(sub){const tw=g.measureText(txt).width;g.fillStyle='#ff6a13';g.font=`700 ${h*.5}px Outfit,sans-serif`;g.fillText(sub,tw+22,h/2)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

// ================= Materialien =================
const STD=o=>new THREE.MeshStandardMaterial(o),PHY=o=>new THREE.MeshPhysicalMaterial(o);
const role=(m,r)=>{m.userData.role=r;return m};
const [gripT,gripN]=grain('#141415',40,[2,.6]);
const M={
 frame:role(PHY({color:0x141518,metalness:.55,roughness:.34,clearcoat:.4,clearcoatRoughness:.3}),'main'),
 frameDS:role(PHY({color:0x141518,metalness:.55,roughness:.34,clearcoat:.4,clearcoatRoughness:.3,side:THREE.DoubleSide}),'main'),
 orange:role(PHY({color:0xff5a06,metalness:.15,roughness:.3,clearcoat:.9,clearcoatRoughness:.15}),'accent'),
 plasticDS:role(STD({color:0x111214,roughness:.5,metalness:0,side:THREE.DoubleSide}),'main'),
 aluP:role(STD({color:0xc4c7cc,roughness:.28,metalness:1}),'main'),
 carbon:role(PHY({color:0xffffff,map:carbon(),roughness:.35,metalness:.1,clearcoat:1,clearcoatRoughness:.08}),'main'),
 plastic:STD({color:0x101113,roughness:.55}),rubber:STD({color:0x0d0d0e,roughness:.9}),
 tire:STD({color:0x121213,roughness:.86,side:THREE.DoubleSide}),
 steel:STD({color:0xc4c8cd,metalness:1,roughness:.22}),dsteel:STD({color:0x2c2f33,metalness:1,roughness:.38}),
 alu:STD({color:0xc9ccd0,metalness:1,roughness:.3}),redAlu:STD({color:0xc4161c,metalness:.9,roughness:.3}),blueAlu:STD({color:0x1f5fd6,metalness:.9,roughness:.3}),
 gold:STD({color:0xd4a437,metalness:1,roughness:.25}),red:PHY({color:0xc91414,roughness:.3,clearcoat:1}),
 caliper:STD({color:0x1a1b1d,metalness:.6,roughness:.4}),battery:STD({color:0x1d3550,roughness:.6}),battery2:STD({color:0x5b1a7a,roughness:.55}),
 cable:STD({color:0x0a0a0a,roughness:.6}),motor:STD({color:0x1b1c1e,metalness:.45,roughness:.42}),
 lens:PHY({color:0xffffff,roughness:.03,metalness:0,transparent:true,opacity:.28,clearcoat:1}),
 emitW:STD({color:0x8c8c88,emissive:0xfff3dc,emissiveIntensity:0,roughness:.3}),
 emitR:STD({color:0x4a0606,emissive:0xff1010,emissiveIntensity:0,roughness:.3}),
 emitRGB:STD({color:0x222222,emissive:0x00ffd0,emissiveIntensity:0,roughness:.3}),
 grip:STD({map:gripT,normalMap:gripN,roughness:1}),grips:STD({color:0x151515,roughness:.85}),foam:STD({color:0x1b1b1b,roughness:1}),
 btn:STD({color:0x26282c,roughness:.5}),
 decal:STD({map:label('KORVA','S5'),transparent:true,roughness:.45,polygonOffset:true,polygonOffsetFactor:-2})
};

M.led=STD({color:0x111111,emissive:0x00e5ff,emissiveIntensity:0,roughness:.4});
// ================= Helfer =================
const V=(x,y,z)=>new THREE.Vector3(x,y,z),Y=V(0,1,0);
function mesh(geo,mat,parent,o={}){const m=new THREE.Mesh(geo,mat);if(o.p)m.position.set(...o.p);if(o.r)m.rotation.set(...o.r);m.castShadow=o.cast!==false;m.receiveShadow=true;parent.add(m);return m}
function tube(a,b,r,mat,parent,seg=24){a=V(...a);b=V(...b);const m=mesh(new THREE.CylinderGeometry(r,r,a.distanceTo(b),seg),mat,parent);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());return m}
function cable(pts,r,parent){return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),40,r,8),M.cable,parent)}
const rbox=(w,h,d,r=.004)=>new RoundedBoxGeometry(w,h,d,2,r);
function arm(x1,y1,x2,y2,r1,r2,z,mat,parent,holes=0,depth=.014){const th=Math.atan2(y2-y1,x2-x1),nx=-Math.sin(th),ny=Math.cos(th),s=new THREE.Shape();
 s.moveTo(x1+nx*r1,y1+ny*r1);s.lineTo(x2+nx*r2,y2+ny*r2);s.absarc(x2,y2,r2,th+Math.PI/2,th-Math.PI/2,true);s.lineTo(x1-nx*r1,y1-ny*r1);s.absarc(x1,y1,r1,th-Math.PI/2,th-1.5*Math.PI,true);
 for(const [x,y] of [[x1,y1],[x2,y2]]){const h=new THREE.Path();h.absarc(x,y,.0065,0,Math.PI*2,true);s.holes.push(h)}
 for(let i=1;i<=holes;i++){const t=i/(holes+1),h=new THREE.Path();h.absarc(x1+(x2-x1)*t,y1+(y2-y1)*t,Math.min(r1,r2)*.45,0,Math.PI*2,true);s.holes.push(h)}
 const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:3,curveSegments:24});g.translate(0,0,-depth/2);return mesh(g,mat,parent,{p:[0,0,z]})}
function extr(pts,depth,mat,parent,z=0){const s=new THREE.Shape();s.moveTo(...pts[0]);for(const p of pts.slice(1))s.lineTo(...p);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.005,bevelSize:.004,bevelSegments:3});g.translate(0,0,-depth/2);return mesh(g,mat,parent,{p:[0,0,z]})}
function fender(ax,ay,f0,f1,r,w,parent){const g=new THREE.CylinderGeometry(r,r,w,48,1,true,(f0+90)*Math.PI/180,(f1-f0)*Math.PI/180);g.rotateX(Math.PI/2);return mesh(g,M.plasticDS,parent,{p:[ax,ay,0]})}
function clear(g){for(const c of [...g.children]){g.remove(c);c.traverse(o=>{if(o.geometry)o.geometry.dispose()})}}
const rz=(cx,cy,lx,ly,a)=>[cx+lx*Math.cos(a)-ly*Math.sin(a),cy+lx*Math.sin(a)+ly*Math.cos(a)];
const D2R=Math.PI/180;

// Stoßdämpfer: 0 Feder, 1 Öl-Hydraulik, 2 Luft
function shock(a,b,parent,type=0){const A=V(...a),B=V(...b),L=A.distanceTo(B),g=new THREE.Group();g.position.copy(A);g.quaternion.setFromUnitVectors(Y,B.clone().sub(A).normalize());parent.add(g);
 const body=type==1?M.gold:M.dsteel;mesh(new THREE.CylinderGeometry(.0075,.0075,L,16),M.steel,g,{p:[0,L/2,0]});
 if(type==2){mesh(new THREE.CylinderGeometry(.016,.016,L*.55,28),M.dsteel,g,{p:[0,L*.62,0]});mesh(new THREE.CylinderGeometry(.0165,.0165,.008,28),M.redAlu,g,{p:[0,L*.36,0]})}
 else{mesh(new THREE.CylinderGeometry(.011,.011,L*.42,20),body,g,{p:[0,L*.72,0]});
  const pts=[];for(let i=0;i<=260;i++){const t=i/260,a2=t*7*Math.PI*2;pts.push(V(Math.cos(a2)*.0138,L*(.12+t*.62),Math.sin(a2)*.0138))}
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),300,.0027,6),type==1?M.red:M.orange,g);
  if(type==1)mesh(new THREE.CylinderGeometry(.009,.009,.04,16),M.gold,g,{p:[.022,L*.8,0]})}
 for(const y of [0,L])mesh(new THREE.CylinderGeometry(.0085,.0085,.02,16),M.steel,g,{p:[0,y,0],r:[Math.PI/2,0,0]})}

// ================= Garage =================
const GAR={};
function garage(){const G=new THREE.Group();scene.add(G);
 const [cMap,cRough,cN]=concrete();
 mesh(new THREE.PlaneGeometry(14,14),PHY({map:cMap,roughnessMap:cRough,normalMap:cN,normalScale:new THREE.Vector2(.6,.6),roughness:1,metalness:0,clearcoat:.25,clearcoatRoughness:.45}),G,{r:[-Math.PI/2,0,0],cast:false});
 const [mt,mn]=grain('#161616',18,[3,2]);mesh(new THREE.PlaneGeometry(1.8,1),STD({map:mt,normalMap:mn,roughness:.95}),G,{p:[0,.002,0],r:[-Math.PI/2,0,0],cast:false});
 const [bt,bn]=blocks(),wm=STD({map:bt,normalMap:bn,roughness:.92});
 mesh(new THREE.PlaneGeometry(10,3.2),wm,G,{p:[0,1.6,-2.05],cast:false});mesh(new THREE.PlaneGeometry(8,3.2),wm,G,{p:[-3.2,1.6,1],r:[0,Math.PI/2,0],cast:false});
 mesh(new THREE.PlaneGeometry(8,3.2),STD({color:0x3a4047,roughness:.45,metalness:.6,normalMap:corrugated()}),G,{p:[3.6,1.6,1],r:[0,-Math.PI/2,0],cast:false});
 mesh(new THREE.PlaneGeometry(10,8),STD({color:0x1a1b1d,roughness:.9}),G,{p:[0,3.2,1],r:[Math.PI/2,0,0],cast:false});
 const wd=STD({map:wood(),roughness:.7});mesh(new THREE.BoxGeometry(2,.05,.62),wd,G,{p:[-.75,.9,-1.68]});
 for(const x of [-1.7,.2])for(const z of [-1.94,-1.42])mesh(new THREE.BoxGeometry(.05,.875,.05),M.dsteel,G,{p:[x,.44,z]});
 mesh(new THREE.BoxGeometry(1.95,.03,.55),wd,G,{p:[-.75,.25,-1.68]});
 mesh(new THREE.PlaneGeometry(1.9,.95),STD({map:pegboard(),roughness:.85}),G,{p:[-.75,1.5,-2.04],cast:false});
 const tb=STD({color:0xa3160f,roughness:.3,metalness:.5});mesh(rbox(.48,.24,.26,.01),tb,G,{p:[-1.35,1.045,-1.72]});mesh(new THREE.TorusGeometry(.06,.008,8,24,Math.PI),M.dsteel,G,{p:[-1.35,1.165,-1.72]});
 for(let i=0;i<4;i++)mesh(rbox(.47,.05,.012,.003),M.dsteel,G,{p:[-1.35,.95+i*.055,-1.587]});
 [0xff5a06,0x111111,0xf2f2f2,0x1f5fd6,0xd01818,0xc9a24a].forEach((c,i)=>{mesh(new THREE.CylinderGeometry(.033,.033,.19,24),STD({color:c,roughness:.3,metalness:.5}),G,{p:[-.95+i*.08,1.02,-1.88]});mesh(new THREE.CylinderGeometry(.03,.033,.03,24),STD({color:0xdddddd,roughness:.4}),G,{p:[-.95+i*.08,1.13,-1.88]})});
 const hd=STD({color:0xff5a06,roughness:.5});for(let i=0;i<5;i++){mesh(new THREE.CylinderGeometry(.014,.016,.1,12),hd,G,{p:[-1.5+i*.09,1.62,-2.02]});mesh(new THREE.CylinderGeometry(.004,.004,.12,8),M.steel,G,{p:[-1.5+i*.09,1.51,-2.02]})}
 for(let i=0;i<4;i++)mesh(rbox(.025,.2+i*.03,.008,.003),M.steel,G,{p:[-.6+i*.07,1.5,-2.025]});
 const tm=STD({color:0x8d9196,metalness:1,roughness:.35});mesh(new THREE.BoxGeometry(.3,.004,.2),tm,G,{p:[-.2,.927,-1.5]});
 for(const [w,d,x,z] of [[.3,.004,-.2,-1.4],[.3,.004,-.2,-1.6],[.004,.2,-.35,-1.5],[.004,.2,-.05,-1.5]])mesh(new THREE.BoxGeometry(w,.025,d),tm,G,{p:[x,.94,z]});
 // Regal + Kartons
 for(const y of [.4,1.0,1.6])mesh(new THREE.BoxGeometry(.5,.03,1.6),M.dsteel,G,{p:[-2.9,y,.6]});for(const z of [-.18,1.38])mesh(new THREE.BoxGeometry(.04,1.8,.04),M.dsteel,G,{p:[-2.66,.9,z]});
 const box=STD({color:0x9c7650,roughness:.9});for(let i=0;i<6;i++)mesh(rbox(.35,.22+Math.random()*.1,.3+Math.random()*.15,.004),box,G,{p:[-2.88,(i%3)*.6+.53,.1+Math.floor(i/3)*.6],r:[0,Math.random()*.3,0]});
 for(let i=0;i<3;i++){const t=new THREE.Group();t.position.set(-2.6,.04+i*.078,-1.2);t.rotation.x=Math.PI/2;G.add(t);buildTire(t,0)}
 // Lampen + Lichtkegel
 const coneM=new THREE.MeshBasicMaterial({color:0xfff1dc,transparent:true,opacity:.028,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 for(const x of [-.9,.9]){mesh(new THREE.BoxGeometry(1.3,.05,.14),STD({color:0x222222,emissive:0xfff6e8,emissiveIntensity:8}),G,{p:[x,3.05,.2],cast:false});const ra=new THREE.RectAreaLight(0xfff4e6,30,1.3,.14);ra.position.set(x,3.0,.2);ra.lookAt(x,0,.2);G.add(ra);
  const cg=new THREE.CylinderGeometry(.7,1.4,3,24,1,true);const cn=new THREE.Mesh(cg,coneM);cn.position.set(x,1.5,.2);cn.scale.z=.5;G.add(cn)}
 const sp=new THREE.SpotLight(0xfff1dd,60,0,.55,.65,2);sp.position.set(1.3,2.9,1.5);sp.target.position.set(0,.35,0);sp.castShadow=true;sp.shadow.mapSize.set(QUAL[qi].sh,QUAL[qi].sh);sp.shadow.bias=-.0002;sp.shadow.normalBias=.015;sp.shadow.camera.near=1;sp.shadow.camera.far=7;G.add(sp,sp.target);GAR.sp=sp;
 const sp2=new THREE.SpotLight(0xdde8ff,22,0,.6,.8,2);sp2.position.set(-1.8,2.4,1.6);sp2.target.position.set(0,.4,0);sp2.castShadow=true;sp2.shadow.mapSize.set(1024,1024);sp2.shadow.bias=-.0003;sp2.shadow.normalBias=.02;G.add(sp2,sp2.target);
 G.add(new THREE.HemisphereLight(0xe8eef5,0x2a2520,.3));
 // Staub
 const n=500,pa=new Float32Array(n*3);for(let i=0;i<n;i++){pa[i*3]=(Math.random()-.5)*4;pa[i*3+1]=Math.random()*3;pa[i*3+2]=(Math.random()-.5)*3}
 const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(pa,3));
 const [dc,dx]=cv(32);const gr0=dx.createRadialGradient(16,16,0,16,16,16);gr0.addColorStop(0,'rgba(255,255,255,1)');gr0.addColorStop(1,'rgba(255,255,255,0)');dx.fillStyle=gr0;dx.fillRect(0,0,32,32);
 GAR.dust=new THREE.Points(dg,new THREE.PointsMaterial({size:.006,map:new THREE.CanvasTexture(dc),transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,color:0xfff3e0}));G.add(GAR.dust);
}

// ================= Roller-Daten =================
const ROOT=new THREE.Group();scene.add(ROOT);const FRAME=new THREE.Group();ROOT.add(FRAME);
const TIRES=[
 {n:'CST 10×3" Offroad (Stock)',d:'Grobstollig, viel Grip auf Schotter und Wiese.',a:.027,b:.0375,k:{w:.016,h:.007,d:.012,rows:[[0,.1265,28,0],[.022,.121,28,.5],[-.022,.121,28,.5]]},vf:1,rf:1,grip:{road:.85,dirt:.75}},
 {n:'PMT 10×2,5" Slick',d:'Rennreifen für Asphalt, wenig Rollwiderstand.',a:.026,b:.032,k:null,vf:1.04,rf:1.12,grip:{road:1.05,dirt:.5}},
 {n:'Tuovt 10×3" Tubeless Hybrid',d:'Pannensicher, Mischprofil.',a:.026,b:.037,k:{w:.01,h:.004,d:.009,rows:[[0,.1255,40,0],[.016,.124,40,.5],[-.016,.124,40,.5]]},vf:1.02,rf:1.06,grip:{road:.95,dirt:.65}}];
const STEM=[{n:'Korva S5 Stock-Lenkstange',d:'Original, Lenker auf 1,10 m.',h:1.10},{n:'Monorim Riser +6 cm',d:'Höher, entspannter für Große.',h:1.16},{n:'Street-Lenkstange −6 cm',d:'Tiefer und agiler, gut für Tricks.',h:1.04}];
const HB=[{n:'Korva Stock-Lenker 56 cm',d:'Original, gerade.',hw:.28},{n:'Monorim Offroad-Lenker 66 cm',d:'Breit, mit Querstrebe.',hw:.33,brace:1},{n:'Alu-Sportlenker 48 cm',d:'Kurz, blank poliert.',hw:.24,alu:1}];
const BAT=[{n:'Korva Stock 48V 13Ah',d:'624 Wh, Standard-Zellen.',v:48,wh:624,L:.34,h:.04,kg:0,maxA:25,mat:'battery'},{n:'Samsung 50S 48V 20Ah',d:'960 Wh, hochstromfest (bis 60 A).',v:48,wh:960,L:.38,h:.04,kg:1.6,maxA:60,mat:'battery'},{n:'Molicel P45B 60V 26Ah',d:'1560 Wh, 60 V – richtig Druck (bis 90 A).',v:60,wh:1560,L:.38,h:.046,kg:3.4,maxA:90,mat:'battery2'}];
const MOT=[{n:'Korva Stock 500W',d:'Original-Nabenmotor, leise.',w:500,kv:11.2,cont:25,wid:.054,col:'motor',kg:0},{n:'Lonnyo 1000W 10"',d:'33H, schneller und kräftiger.',w:1000,kv:15,cont:55,wid:.06,col:'dsteel',kg:1.2,ring:1},{n:'Lonnyo 1600W 10" 40H',d:'Fetter Magnet, viel Drehmoment.',w:1600,kv:18,cont:85,wid:.066,col:'dsteel',kg:2.3,ring:1,fins:1}];
const CT=[{n:'Korva Stock 48V 15A',d:'Original, Sinus, 20 km/h ABE.',type:'china',wave:'sine',battA:15,phA:30,maxV:60,L:.13,mat:'alu',cap:20},
 {n:'Joya 48V 30A Dual-Mode',d:'China-Controller, Sinus oder Rechteck umschaltbar.',type:'china',wave:'square',battA:30,phA:60,maxV:60,L:.15,mat:'dsteel',cap:0},
 {n:'Flipsky 75100 (VESC)',d:'VESC – alles einstellbar im VESC Tool.',type:'vesc',hwBatt:100,hwPh:100,maxV:75,L:.15,mat:'blueAlu'},
 {n:'Spintend Ubox 85150 (VESC)',d:'Großer VESC mit Alu-Kühlkörper.',type:'vesc',hwBatt:150,hwPh:150,maxV:85,L:.17,mat:'redAlu'}];
BAT.push({n:'Joyor S10 60V 18Ah',d:'1080 Wh, Original S10-S.',v:60,wh:1080,L:.38,h:.044,kg:2.2,maxA:50,mat:'battery'},
 {n:'Dualtron 72V 40Ah',d:'2880 Wh, LG-Zellen, Thunder 3.',v:72,wh:2880,L:.38,h:.05,kg:6,maxA:150,mat:'battery2'},
 {n:'Dualtron Mini 52V 13Ah',d:'676 Wh, Original Mini.',v:52,wh:676,L:.34,h:.038,kg:.3,maxA:35,mat:'battery'},
 {n:'Kukirin G4 Max 60V 35,2Ah',d:'2112 Wh, riesiger Akku.',v:60,wh:2112,L:.38,h:.05,kg:4.6,maxA:90,mat:'battery'},
 {n:'Kukirin G2 Max 48V 20Ah',d:'960 Wh, Original G2 Max.',v:48,wh:960,L:.38,h:.04,kg:1.6,maxA:40,mat:'battery'},
 {n:'Kaabo 60V 24,5Ah',d:'1470 Wh, Mantis King GT.',v:60,wh:1470,L:.38,h:.046,kg:3,maxA:70,mat:'battery2'},
 {n:'Segway 36V 15,3Ah',d:'551 Wh, Ninebot Max G2.',v:36,wh:551,L:.34,h:.036,kg:0,maxA:25,mat:'battery'},
 {n:'Xiaomi 36V 12,4Ah',d:'446 Wh, Xiaomi 4 Pro.',v:36,wh:446,L:.32,h:.034,kg:-.4,maxA:20,mat:'battery'},
 {n:'Navee 48V 12,5Ah',d:'600 Wh, Navee S60.',v:48,wh:600,L:.34,h:.038,kg:0,maxA:25,mat:'battery'});
MOT.push({n:'Joyor 1000W 10"',d:'Original S10-S.',w:1000,kv:22,cont:50,wid:.058,col:'dsteel',kg:1,ring:1},
 {n:'Minimotors BLDC 2700W 11"',d:'Dualtron Thunder 3.',w:2700,kv:27,cont:110,wid:.07,col:'dsteel',kg:3.5,ring:1,fins:1},
 {n:'Minimotors 450W 8"',d:'Dualtron Mini.',w:450,kv:15,cont:22,wid:.05,col:'motor',kg:-.5},
 {n:'Kukirin 1600W 11"',d:'G4 Max.',w:1600,kv:28,cont:80,wid:.064,col:'dsteel',kg:2.2,ring:1},
 {n:'Kukirin 1000W 10"',d:'G2 Max.',w:1000,kv:18,cont:50,wid:.058,col:'motor',kg:1},
 {n:'Kaabo 1100W 10"',d:'Mantis King GT.',w:1100,kv:22,cont:55,wid:.06,col:'dsteel',kg:1.2,ring:1},
 {n:'Segway 450W',d:'Ninebot Max G2 (Hinterrad).',w:450,kv:12,cont:20,wid:.05,col:'motor',kg:0},
 {n:'Xiaomi 350W',d:'Xiaomi 4 Pro.',w:350,kv:12,cont:16,wid:.048,col:'motor',kg:-.3},
 {n:'Navee 500W',d:'Navee S60.',w:500,kv:11,cont:24,wid:.054,col:'motor',kg:0});
CT.push({n:'Joyor S10 Dual 60V 25A',d:'Original S10-S, Dual-Motor.',type:'china',wave:'sine',battA:25,phA:50,maxV:67,L:.16,mat:'dsteel',cap:0},
 {n:'Minimotors 72V Dual (EY3)',d:'Dualtron-Controller, Sinus.',type:'china',wave:'sine',battA:70,phA:110,maxV:84,L:.18,mat:'dsteel',cap:0},
 {n:'Minimotors 52V 25A',d:'Dualtron Mini.',type:'china',wave:'sine',battA:22,phA:40,maxV:60,L:.13,mat:'alu',cap:0},
 {n:'Kukirin 60V Dual 35A',d:'G4 Max.',type:'china',wave:'sine',battA:35,phA:70,maxV:67,L:.16,mat:'dsteel',cap:0},
 {n:'Kukirin 48V 25A',d:'G2 Max.',type:'china',wave:'sine',battA:25,phA:45,maxV:60,L:.14,mat:'alu',cap:0},
 {n:'Kaabo 60V Dual 30A',d:'Mantis King GT.',type:'china',wave:'sine',battA:30,phA:60,maxV:67,L:.16,mat:'dsteel',cap:0},
 {n:'Segway Stock 36V',d:'Ninebot G2, 20 km/h (eKFV).',type:'china',wave:'sine',battA:15,phA:28,maxV:42,L:.12,mat:'alu',cap:20},
 {n:'Xiaomi Stock 36V',d:'Xiaomi 4 Pro, 20 km/h (eKFV).',type:'china',wave:'sine',battA:13,phA:24,maxV:42,L:.12,mat:'alu',cap:20},
 {n:'Navee Stock 48V',d:'Navee S60, 20 km/h (eKFV).',type:'china',wave:'sine',battA:16,phA:30,maxV:55,L:.13,mat:'alu',cap:20});
// ---- Modelle (Werte ca.) ----
const MODELS=[
 {id:'s5',n:'Joyor S5',tag:'Dein Roller',decal:['KORVA','S5'],main:'#141518',acc:'#ff5a06',sc:[1,1,1],st:{},spec:'500 W · 48 V 13 Ah · 20 km/h'},
 {id:'s10',n:'Joyor S10-S',tag:'Dual-Motor Offroad',decal:['JOYOR','S10'],main:'#17181b',acc:'#ff6a00',sc:[1.05,1.04,1.1],st:{battery:3,motor:3,fmotor:3,controller:4,farm:2,rarm:2,fshock:1,rshock:1,ffender:1},spec:'2 × 1000 W · 60 V 18 Ah · ca. 55 km/h'},
 {id:'thunder3',n:'Dualtron Thunder 3',tag:'Hyper-Scooter',decal:['DUALTRON','T3'],main:'#101113',acc:'#ffb000',sc:[1.14,1.08,1.2],st:{battery:4,motor:4,fmotor:4,controller:5,farm:2,rarm:2,fshock:1,rshock:1,handlebar:1,ffender:1,tires:1},spec:'2 × 2700 W · 72 V 40 Ah · ca. 85 km/h'},
 {id:'dtmini',n:'Dualtron Mini',tag:'Kompakt & leicht',decal:['DUALTRON','MINI'],main:'#1a1b1e',acc:'#2e8bff',sc:[.94,.96,.9],st:{battery:5,motor:5,controller:6,farm:2,rarm:2,handlebar:2},spec:'450 W · 52 V 13 Ah · ca. 35 km/h'},
 {id:'g4max',n:'Kukirin G4 Max',tag:'Allrad-Monster',decal:['KUKIRIN','G4 MAX'],main:'#2a2c30',acc:'#ff6a00',sc:[1.08,1.05,1.12],st:{battery:6,motor:6,fmotor:6,controller:7,farm:2,rarm:2,fshock:1,rshock:1,handlebar:1,ffender:2},spec:'2 × 1600 W · 60 V 35 Ah · ca. 75 km/h'},
 {id:'g2max',n:'Kukirin G2 Max',tag:'Allrounder',decal:['KUKIRIN','G2 MAX'],main:'#1e2023',acc:'#e0262b',sc:[1,1,1.02],st:{battery:7,motor:7,controller:8,ffender:1},spec:'1000 W · 48 V 20 Ah · ca. 40 km/h'},
 {id:'mantis',n:'Kaabo Mantis King GT',tag:'Sport-Dual',decal:['KAABO','MANTIS'],main:'#141414',acc:'#d0151a',sc:[1.06,1.04,1.1],st:{battery:8,motor:8,fmotor:8,controller:9,farm:2,rarm:2,fshock:1,rshock:1,ffender:1},spec:'2 × 1100 W · 60 V 24,5 Ah · ca. 60 km/h'},
 {id:'g2',n:'Segway Ninebot Max G2',tag:'Pendler (eKFV)',decal:['SEGWAY','G2'],main:'#3a3d42',acc:'#202226',sc:[1,1.02,.98],st:{battery:9,motor:9,controller:10,tires:2,ffender:2,rfender:2},spec:'450 W · 36 V 15 Ah · 20 km/h'},
 {id:'mi4pro',n:'Xiaomi Electric Scooter 4 Pro',tag:'Klassiker (eKFV)',decal:['XIAOMI','4 PRO'],main:'#2c2d30',acc:'#c1272d',sc:[.98,1,.94],st:{battery:10,motor:10,controller:11,tires:1,ffender:1},spec:'350 W · 36 V 12 Ah · 20 km/h'},
 {id:'s60',n:'Navee S60',tag:'Offroad-Pendler (eKFV)',decal:['NAVEE','S60'],main:'#26292d',acc:'#8f969d',sc:[1.02,1.02,1.04],st:{battery:11,motor:11,controller:12,fshock:1,ffender:1},spec:'500 W · 48 V 12,5 Ah · 20 km/h'}];
let curModel=0;
const SHOCK=[{n:'Korva Stock-Federbein',d:'Stahlfeder, orange.'},{n:'Monorim Öl-Hydraulik',d:'Einstellbar, mit Ausgleichsbehälter.'},{n:'DNM Luftfederbein',d:'Luftkammer, sehr leicht.'}];
const ARMS=[{n:'Korva Stock-Schwinge',d:'Einarmig, orange.'},{n:'Monorim CNC-Schwinge',d:'Gefräst mit Aussparungen.'},{n:'Doppelschwinge verstärkt',d:'Beidseitig geführt – sehr stabil.'}];
const H_=()=>STEM[parts.stem.variant].h,hw=()=>HB[parts.handlebar.variant].hw;
const FFEND=[{n:'Ohne (Stock)',d:'Der S5 hat vorne serienmäßig keinen Kotflügel.',f:null},{n:'Kurzer Kotflügel',d:'Hält das Gröbste ab.',f:[30,110]},{n:'Langer Kotflügel + Lappen',d:'Komplett trocken.',f:[10,125],flap:1}];
const RFEND=[{n:'Korva Stock-Kotflügel',d:'Original hinten.',f:[35,165]},{n:'Sport-Kotflügel kurz',d:'Stummel-Look.',f:[50,140]},{n:'Langer Kotflügel + Lappen',d:'Mit Spritzschutz.',f:[35,188],flap:1}];
const tail=()=>{const f=RFEND[parts.rfender.variant].f,a=(f[1]-7)*D2R,r=.157;return [-.47+r*Math.cos(a),.128+r*Math.sin(a),a-Math.PI]};

function buildTire(par,v){const T=TIRES[v],rc=.125-T.a,pts=[new THREE.Vector2(.072,-T.b*.85)];
 for(let i=0;i<=28;i++){const ph=-Math.PI/2+Math.PI*i/28,c=Math.cos(ph),s=Math.sin(ph);pts.push(new THREE.Vector2(rc+T.a*Math.sign(c)*Math.pow(Math.abs(c),.5),T.b*Math.sign(s)*Math.pow(Math.abs(s),.55)))}
 pts.push(new THREE.Vector2(.072,T.b*.85));const g=new THREE.LatheGeometry(pts,96);g.rotateX(Math.PI/2);mesh(g,M.tire,par);
 if(!T.k){for(const z of [-.008,.008])mesh(new THREE.TorusGeometry(.1255,.0012,6,96),M.rubber,par,{p:[0,0,z]});return}
 let n=0;for(const r of T.k.rows)n+=r[2];const im=new THREE.InstancedMesh(new THREE.BoxGeometry(T.k.w,T.k.h,T.k.d),M.tire,n);im.castShadow=im.receiveShadow=true;
 const o=new THREE.Object3D();let i=0;for(const [z,rr,cnt,ph] of T.k.rows)for(let j=0;j<cnt;j++){const a=(j+ph)/cnt*Math.PI*2;o.position.set(Math.cos(a)*rr,Math.sin(a)*rr,z);o.rotation.set(0,0,a-Math.PI/2);o.updateMatrix();im.setMatrixAt(i++,o.matrix)}par.add(im)}
function spokeDisk(z,par,holes,inner=0){const s=new THREE.Shape();s.absarc(0,0,.0715,0,Math.PI*2,false);if(inner){const h=new THREE.Path();h.absarc(0,0,inner,0,Math.PI*2,true);s.holes.push(h)}
 for(let i=0;i<holes;i++){const a=i/holes*Math.PI*2,h=new THREE.Path();h.absarc(Math.cos(a)*.047,Math.sin(a)*.047,.018,0,Math.PI*2,true);s.holes.push(h)}
 mesh(new THREE.ExtrudeGeometry(s,{depth:.004,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:1,curveSegments:32}),M.frame,par,{p:[0,0,z]})}

// ================= Rahmen =================
function buildFrame(){const g=FRAME;
 mesh(rbox(.62,.018,.19,.007),M.frame,g,{p:[0,.206,0]});
 for(const s of [1,-1])mesh(rbox(.62,.058,.012),M.frame,g,{p:[0,.179,.089*s]});
 for(const s of [1,-1])mesh(new THREE.BoxGeometry(.012,.055,.17),M.frame,g,{p:[.304*s,.179,0]});
 cable([[.12,.183,.035],[.02,.168,.065],[-.25,.168,.065],[-.29,.162,.065]],.004,g);cable([[.28,.183,0],[.30,.19,0],[.33,.27,0],[.36,.42,0]],.005,g);
 extr([[.255,.15],[.30,.15],[.392,.268],[.392,.40],[.345,.40],[.338,.30],[.29,.218],[.255,.218]],.08,M.frame,g);
 tube([.37,.285,0],[.366,.47,0],.027,M.frame,g,32);mesh(new THREE.CylinderGeometry(.031,.031,.05,32),M.frame,g,{p:[.366,.445,0]});
 mesh(rbox(.012,.09,.024),M.frame,g,{p:[.399,.45,0],r:[0,0,-.12]});mesh(new THREE.CylinderGeometry(.007,.007,.03,16),M.orange,g,{p:[.405,.5,0],r:[Math.PI/2,0,0]});
 // Gabelbrücke + linkes Bein (einarmig)
 mesh(rbox(.05,.03,.1),M.frame,g,{p:[.385,.292,-.025]});tube([.387,.285,-.055],[.397,.205,-.055],.0135,M.frame,g);
 mesh(rbox(.035,.022,.035),M.frame,g,{p:[.412,.297,-.07]});
 // Heck
 extr([[-.295,.15],[-.295,.218],[-.345,.225],[-.365,.19],[-.335,.15]],.14,M.frame,g);
 mesh(rbox(.03,.03,.014),M.frame,g,{p:[-.29,.157,-.055]});mesh(rbox(.03,.022,.03),M.frame,g,{p:[-.338,.207,-.072]});
 // Ladebuchse
 mesh(new THREE.CylinderGeometry(.011,.011,.006,20),M.rubber,g,{p:[.24,.218,.075]});
 for(const s of [1,-1])mesh(new THREE.PlaneGeometry(.17,.032),M.decal,g,{p:[-.05,.18,.0957*s],r:[0,s>0?0:Math.PI,0],cast:false});
}

// ================= Bauteile =================
const P=[];const def=o=>P.push(o);
// ---- Cockpit ----
def({id:'stem',grp:'Cockpit',name:'Lenkstange',rdir:[0,1,0],focus:[.35,.8,0],variants:STEM,
 build(g,v){const H=STEM[v].h;tube([.366,.47,0],[.332,H-.015,0],.0225,M.frame,g,32);const yq=.70,xq=.366-.034*(yq-.47)/(H-.485);
  mesh(new THREE.CylinderGeometry(.027,.027,.035,28),M.frame,g,{p:[xq,yq,0],r:[0,0,.05]});mesh(rbox(.012,.06,.016,.004),M.orange,g,{p:[xq+.03,yq,0]});
  mesh(new THREE.CylinderGeometry(.02,.02,.095,28),M.frame,g,{p:[.331,H,0],r:[Math.PI/2,0,0]});
  mesh(new THREE.PlaneGeometry(.04,.02),STD({map:label('S5','',256,128),transparent:true,roughness:.4}),g,{p:[.3745,.62,0],r:[0,Math.PI/2,0],cast:false})},
 fast(){return [{p:[.366,.445,.031],d:[0,0,1],k:'screw'},{p:[.366,.445,-.031],d:[0,0,-1],k:'screw'}]}});
def({id:'handlebar',grp:'Cockpit',name:'Lenker',mount:'stem',rdir:[0,1,0],focus:[.33,1.1,0],variants:HB,
 build(g,v){const H=H_(),B=HB[v],w=B.hw,mat=B.alu?M.aluP:M.frame;mesh(new THREE.CylinderGeometry(.0125,.0125,w*2-.01,24),mat,g,{p:[.331,H,0],r:[Math.PI/2,0,0]});
  if(B.brace){mesh(new THREE.CylinderGeometry(.008,.008,.26,16),mat,g,{p:[.331,H+.04,0],r:[Math.PI/2,0,0]});for(const s of [1,-1])tube([.331,H,.17*s],[.331,H+.04,.12*s],.008,mat,g)}
  mesh(rbox(.02,.042,.075),M.frame,g,{p:[.352,H,0]})},
 fast(){const H=H_(),r=[];for(const y of [.012,-.012])for(const z of [.024,-.024])r.push({p:[.3625,H+y,z],d:[1,0,0],k:'screw'});return r}});
def({id:'grips',grp:'Cockpit',name:'Griffe',mount:'handlebar',rdir:[0,0,1],focus:[.33,1.1,.25],
 variants:[{n:'Korva Stock-Griffe',d:'Gummi, aufgeschoben.'},{n:'ODI Lock-On',d:'Mit Alu-Klemmringen, orange.'},{n:'Schaumstoff lang',d:'Weich, Offroad-Style.'}],
 build(g,v){const H=H_(),w=hw();for(const s of [1,-1]){const z=(w-.06)*s;
  if(v==2)mesh(new THREE.CylinderGeometry(.019,.019,.13,28),M.foam,g,{p:[.331,H,z],r:[Math.PI/2,0,0]});
  else{mesh(new THREE.CylinderGeometry(.017,.017,.12,28),M.grips,g,{p:[.331,H,z],r:[Math.PI/2,0,0]});for(let i=0;i<9;i++)mesh(new THREE.TorusGeometry(.0172,.0012,6,24),M.grips,g,{p:[.331,H,(w-.11+i*.011)*s]})}
  mesh(new THREE.CylinderGeometry(.015,.015,.012,20),v==1?M.orange:M.plastic,g,{p:[.331,H,(w+.004)*s],r:[Math.PI/2,0,0]});
  if(v==1)for(const e of [-.058,.058])mesh(new THREE.CylinderGeometry(.0185,.0185,.008,24),M.orange,g,{p:[.331,H,z+e*s],r:[Math.PI/2,0,0]})}},
 fast(v){if(v!=1)return [];const H=H_(),w=hw();return [{p:[.331,H-.0185,w-.002],d:[0,-1,0],k:'screw'},{p:[.331,H-.0185,-(w-.002)],d:[0,-1,0],k:'screw'}]}});
def({id:'display',grp:'Cockpit',name:'Display',mount:'handlebar',rdir:[0,1,0],focus:[.32,1.12,0],
 variants:[{n:'Korva Stock-LCD',d:'Farb-LCD: Tempo, Stufe, Strecke.'},{n:'Minimotors EY4 TFT',d:'Großer Farbbildschirm mit Tacho-Bogen.'},{n:'QS-R1 Rund-Display',d:'Kompakt und rund.'}],
 build(g,v,p){const H=H_(),d=new THREE.Group();d.position.set(.322,H+.028,0);d.rotation.z=.38;g.add(d);
  const L=[.06,.075,.06][v],Dd=[.095,.115,.06][v];
  if(v<2){mesh(rbox(L,.02,Dd),M.plastic,d);if(v==1)mesh(rbox(L+.004,.012,Dd+.004,.003),M.orange,d,{p:[0,-.006,0]})}
  else{mesh(new THREE.CylinderGeometry(.032,.032,.02,40),M.plastic,d);mesh(new THREE.TorusGeometry(.031,.0025,8,40),M.steel,d,{p:[0,.01,0],r:[Math.PI/2,0,0]})}
  const [c,ctx]=v==2?cv(256,256):cv(256,160),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const sm=STD({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:0,roughness:.1});
  mesh(v==2?new THREE.CircleGeometry(.025,40):new THREE.PlaneGeometry(Dd*.78,L*.72),sm,d,{p:[0,.0104,0],r:[-Math.PI/2,0,-Math.PI/2],cast:false});
  mesh(new THREE.BoxGeometry(.02,.012,.03),M.plastic,d,{p:[0,-.015,0]});p.scr={c,ctx,t,sm,v}},
 fast(v){const H=H_(),L=[.06,.075,.06][v],a=.38,x=.322-(L/2)*Math.cos(a),y=H+.028-(L/2)*Math.sin(a);return [{p:[x,y,.018],d:[-Math.cos(a),-Math.sin(a),0],k:'screw'},{p:[x,y,-.018],d:[-Math.cos(a),-Math.sin(a),0],k:'screw'},{p:[.357,H-.032,0],d:[1,0,0],k:'plug'}]}});
def({id:'throttle',grp:'Cockpit',name:'Gasgriff',mount:'handlebar',rdir:[0,0,1],focus:[.33,1.1,.15],
 variants:[{n:'Korva Stock-Daumengas',d:'Original-Daumenhebel.'},{n:'X300 Alu-Daumengas',d:'CNC-gefräst, rot eloxiert, Hall-Sensor.'},{n:'Domino Drehgas',d:'Drehgriff wie beim Motorrad.'}],
 build(g,v){const H=H_(),z=hw()-.135;mesh(new THREE.CylinderGeometry(.019,.019,.024,24),v==1?M.redAlu:M.plastic,g,{p:[.331,H,z],r:[Math.PI/2,0,0]});
  if(v<2)mesh(rbox(.032,.005,.026,.002),v==1?M.redAlu:M.plastic,g,{p:[.305,H-.012,z+.004],r:[0,0,.55]});
  else{mesh(new THREE.CylinderGeometry(.021,.021,.036,28),M.grips,g,{p:[.331,H,z+.03],r:[Math.PI/2,0,0]});mesh(new THREE.TorusGeometry(.021,.003,8,28),M.orange,g,{p:[.331,H,z+.012]})}
  cable([[.345,H,z],[.37,H-.04,.05],[.36,H-.03,.012]],.0025,g)},
 fast(){const H=H_(),z=hw()-.135;return [{p:[.331,H-.019,z],d:[0,-1,0],k:'screw'},{p:[.358,H-.056,.012],d:[1,0,0],k:'plug'}]}});
def({id:'buttons',grp:'Cockpit',name:'Knöpfe',mount:'handlebar',rdir:[0,0,-1],focus:[.33,1.1,-.12],
 variants:[{n:'Korva Stock-Bedieneinheit',d:'Licht, Modus, Hupe.'},{n:'Alu-Taster',d:'Massive Metallknöpfe.'},{n:'RGB-Taster',d:'Leuchten im Dunkeln.'}],
 build(g,v){const H=H_(),z=-(hw()-.165);mesh(v==1?new THREE.CylinderGeometry(.02,.02,.03,24):rbox(.032,.03,.03),v==1?M.alu:M.plastic,g,{p:[.333,H+.004,z],r:v==1?[Math.PI/2,0,0]:[0,0,0]});
  for(const dz of [-.007,.007])mesh(new THREE.CylinderGeometry(.0045,.0045,.006,16),v==2?M.emitRGB:v==1?M.steel:M.btn,g,{p:[.318,H+.01,z+dz],r:[0,0,Math.PI/2]})},
 fast(){const H=H_(),z=-(hw()-.165);return [{p:[.333,H-.0115,z],d:[0,-1,0],k:'screw'},{p:[.358,H-.056,-.012],d:[1,0,0],k:'plug'}]}});
def({id:'brakelever',grp:'Cockpit',name:'Bremshebel + Klingel',mount:'handlebar',rdir:[0,0,-1],focus:[.34,1.1,-.17],
 variants:[{n:'Korva Stock-Hebel',d:'Mit integrierter Klingel.'},{n:'Xtech Hydraulik-Hebel',d:'Mit Ausgleichsbehälter.'},{n:'Alu-Kurzhebel',d:'Zwei-Finger-Hebel.'}],
 build(g,v){const H=H_(),bz=-(hw()-.13);mesh(new THREE.CylinderGeometry(.019,.019,.022,20),v==1?M.dsteel:M.plastic,g,{p:[.331,H,bz],r:[Math.PI/2,0,0]});
  mesh(rbox(.01,.006,v==2?.075:.11,.002),v==0?M.plastic:M.alu,g,{p:[.36,H-.006,bz+(v==2?.045:.06)],r:[0,.12,0]});
  if(v==1)mesh(rbox(.024,.016,.02,.003),M.dsteel,g,{p:[.333,H+.019,bz]});if(v==0)mesh(new THREE.SphereGeometry(.009,16,8,0,Math.PI*2,0,Math.PI/2),M.steel,g,{p:[.333,H+.019,bz-.01]});
  cable([[.345,H,bz],[.38,H-.04,-.06],[.37,H-.15,0],[.37,.9,.0]],.0028,g)},
 fast(){const H=H_();return [{p:[.331,H-.019,-(hw()-.13)],d:[0,-1,0],k:'screw'}]}});
// ---- Licht ----
def({id:'headlight',grp:'Licht',name:'Scheinwerfer',mount:'stem',rdir:[1,0,0],focus:[.38,.86,0],
 variants:[{n:'Korva Stock-Halogen',d:'Original-Frontlicht.'},{n:'Gaciron LED-Ring',d:'Tagfahrlicht-Ring, sehr hell.'},{n:'Doppel-LED Offroad',d:'Zwei Scheinwerfer.'}],
 build(g,v){mesh(rbox(.016,.034,.05),M.plastic,g,{p:[.372,.86,0]});const lamps=v==2?[[.024,.02],[-.024,.02]]:[[0,v==1?.034:.03]];
  for(const [z,r] of lamps){mesh(new THREE.CylinderGeometry(r,r*.85,.035,32),M.plastic,g,{p:[.396,.86,z],r:[0,0,Math.PI/2]});
   mesh(new THREE.CircleGeometry(r*.88,32),v==1?M.dsteel:M.emitW,g,{p:[.4125,.86,z],r:[0,Math.PI/2,0],cast:false});
   if(v==1)mesh(new THREE.TorusGeometry(r*.72,.0035,8,40),M.emitW,g,{p:[.414,.86,z],r:[0,Math.PI/2,0]});
   mesh(new THREE.CircleGeometry(r*.9,32),M.lens,g,{p:[.4145,.86,z],r:[0,Math.PI/2,0],cast:false})}},
 fast(){return [{p:[.372,.86,.025],d:[0,0,1],k:'screw'},{p:[.372,.86,-.025],d:[0,0,-1],k:'screw'},{p:[.3685,.80,0],d:[1,0,0],k:'plug'}]}});
def({id:'taillight',grp:'Licht',name:'Rücklicht',mount:'rfender',rdir:[-1,0,0],focus:[-.6,.2,0],
 variants:[{n:'Korva Stock-LED',d:'Kleines Original-Rücklicht.'},{n:'LED-Streifen',d:'Breiter Leuchtstreifen.'},{n:'Bremslicht Plus',d:'Groß, blinkt.'}],
 build(g,v){const [x,y,a]=tail(),[w,h]=[[.05,.022],[.10,.012],[.07,.03]][v],t=new THREE.Group();t.position.set(x,y,0);t.rotation.z=a;g.add(t);
  mesh(rbox(.02,h,w,.003),M.plastic,t);mesh(new THREE.BoxGeometry(.003,h*.8,w*.9),M.emitR,t,{p:[-.0105,0,0]})},
 fast(v){const [x,y,a]=tail(),h=[.022,.012,.03][v],[sx,sy]=rz(x,y,0,h/2,a),up=[-Math.sin(a),Math.cos(a),0],pa=120*D2R;
  return [{p:[sx,sy,.016],d:up,k:'screw'},{p:[sx,sy,-.016],d:up,k:'screw'},{p:[-.47+.147*Math.cos(pa),.128+.147*Math.sin(pa),0],d:[Math.cos(pa),Math.sin(pa),0],k:'plug'}]}});
def({id:'led',grp:'Licht',name:'LED-Beleuchtung',rdir:[0,-1,0],focus:[0,.15,.1],
 variants:[{n:'Ohne (Stock)',d:'Serienmäßig keine Unterbodenbeleuchtung.'},{n:'RGB-LED-Streifen',d:'Unter dem Trittbrett, Farbe & Effekt im Feintuning.'},{n:'Neon-Rohre',d:'Dicke Leuchtröhren links und rechts.'}],
 build(g,v,p){if(!v)return;for(const s of [1,-1]){if(v==1)mesh(new THREE.BoxGeometry(.56,.006,.008),M.led,g,{p:[0,.152,.0925*s],cast:false});else mesh(new THREE.CylinderGeometry(.007,.007,.56,12),M.led,g,{p:[0,.148,.09*s],r:[0,0,Math.PI/2],cast:false})}
  for(const x of [-.2,.2]){const l=new THREE.PointLight(0x00e5ff,0,1.8,2);l.position.set(x,.09,0);g.add(l);p.lights.push(l)}},
 fast(v){return v?[{p:[.29,.15,.09],d:[0,-1,0],k:'plug'}]:[]}});
// ---- Fahrwerk vorne ----
def({id:'farm',grp:'Fahrwerk vorne',name:'Schwinge vorne',rdir:[.6,-.3,-1],focus:[.45,.17,-.05],variants:ARMS,
 build(g,v){const mat=v==1?M.frame:M.orange;arm(.397,.205,.502,.128,.022,.019,-.055,mat,g,v==1?2:0);
  if(v==2){mesh(rbox(.05,.03,.06),M.frame,g,{p:[.385,.292,.03]});tube([.387,.285,.055],[.397,.205,.055],.0135,M.frame,g);arm(.397,.205,.502,.128,.022,.019,.055,mat,g)}
  mesh(new THREE.CylinderGeometry(.0065,.0065,v==2?.13:.03,12),M.steel,g,{p:[.397,.205,v==2?0:-.055],r:[Math.PI/2,0,0]})},
 fast(v){const r=[{p:[.397,.205,-.0635],d:[0,0,-1],k:'nut'}];if(v==2)r.push({p:[.397,.205,.0635],d:[0,0,1],k:'nut'});return r}});
def({id:'fshock',grp:'Fahrwerk vorne',name:'Federbein vorne',mount:'farm',rdir:[.3,.3,-1],focus:[.45,.22,-.08],variants:SHOCK,
 build(g,v){shock([.42,.297,-.08],[.476,.147,-.08],g,v)},
 fast(){return [{p:[.42,.297,-.091],d:[0,0,-1],k:'screw'},{p:[.476,.147,-.091],d:[0,0,-1],k:'screw'}]}});
def({id:'fwheel',grp:'Fahrwerk vorne',name:'Vorderreifen',mount:'farm',rdir:[0,0,1],focus:[.5,.13,0],variants:TIRES,
 build(g,v,p){const s=new THREE.Group();s.position.set(.502,.128,0);g.add(s);buildTire(s,v);mesh(new THREE.CylinderGeometry(.072,.072,.05,48,1,true),M.frameDS,s,{r:[Math.PI/2,0,0]});
  spokeDisk(-.018,s,5);spokeDisk(.014,s,5);mesh(new THREE.CylinderGeometry(.02,.02,.07,24),M.steel,s,{r:[Math.PI/2,0,0]});mesh(new THREE.CylinderGeometry(.0055,.0055,.13,12),M.steel,s,{r:[Math.PI/2,0,0]});p.spin=s},
 fast(){return [{p:[.502,.128,-.0635],d:[0,0,-1],k:'nut'},{p:[.502,.128,.036],d:[0,0,1],k:'nut'}]}});
def({id:'fbrake',grp:'Fahrwerk vorne',name:'Bremse vorne',mount:'fwheel',rdir:[0,.4,-1],focus:[.49,.17,-.05],
 variants:[{n:'Korva Stock mech. 120 mm',d:'Seilzug-Scheibenbremse.',r:.055,dec:6.8},{n:'Zoom Hydraulik 140 mm',d:'Deutlich bissiger.',r:.062,dec:8.2},{n:'Xtech HB100 160 mm',d:'Halbhydraulisch, große Scheibe.',r:.068,dec:9.5}],
 build(g,v,p){const B=this.variants[v],s=new THREE.Group();s.position.set(.502,.128,0);g.add(s);
  mesh(new THREE.CylinderGeometry(B.r,B.r,.002,48),M.steel,s,{p:[0,0,-.043],r:[Math.PI/2,0,0]});mesh(new THREE.CylinderGeometry(.028,.028,.004,24),M.dsteel,s,{p:[0,0,-.043],r:[Math.PI/2,0,0]});
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;mesh(new THREE.CylinderGeometry(.003,.003,.003,8),M.dsteel,s,{p:[Math.cos(a)*(B.r-.01),Math.sin(a)*(B.r-.01),-.043],r:[Math.PI/2,0,0]})}
  const ca=1.75,[cx,cy]=[.502+(B.r+.003)*Math.cos(ca),.128+(B.r+.003)*Math.sin(ca)];mesh(rbox(.034,.024,.016),v==0?M.caliper:v==1?M.red:M.gold,g,{p:[cx,cy,-.048],r:[0,0,ca+Math.PI/2]});
  tube([cx,cy,-.054],[.44,.24,-.07],.003,M.cable,g)},
 fast(v){const r=this.variants[v].r,ca=1.75,t=[-Math.sin(ca),Math.cos(ca)];const cx=.502+(r+.003)*Math.cos(ca),cy=.128+(r+.003)*Math.sin(ca);return [{p:[cx+t[0]*.011,cy+t[1]*.011,-.056],d:[0,0,-1],k:'screw'},{p:[cx-t[0]*.011,cy-t[1]*.011,-.056],d:[0,0,-1],k:'screw'}]}});
def({id:'ffender',grp:'Fahrwerk vorne',name:'Kotflügel vorne',mount:'farm',rdir:[0,1,0],focus:[.5,.25,0],variants:FFEND,
 build(g,v){const F=FFEND[v];if(!F.f)return;fender(.502,.128,F.f[0],F.f[1],.148,.088,g);tube([.502,.276,-.04],[.46,.19,-.055],.004,M.dsteel,g);
  if(F.flap){const a=F.f[0]*D2R;mesh(new THREE.PlaneGeometry(.07,.06),M.rubber,g,{p:[.502+.15*Math.cos(a)+.01,.128+.15*Math.sin(a)-.03,0],r:[0,Math.PI/2,0]})}},
 fast(v){return FFEND[v].f?[{p:[.502,.2775,.025],d:[0,1,0],k:'screw'},{p:[.502,.2775,-.025],d:[0,1,0],k:'screw'}]:[]}});
def({id:'fmotor',grp:'Fahrwerk vorne',name:'Frontmotor (Dual)',mount:'farm',rdir:[0,0,1],focus:[.5,.13,0],
 variants:[{n:'Ohne (Stock)',d:'Nur Heckantrieb.'},...MOT.slice(1).map(x=>({n:x.n+' (vorne)',d:'Zweiter Motor vorne – Dual Motor.'}))],
 build(g,v,p){if(!v)return;const Mo=MOT[v],s=new THREE.Group();s.position.set(.502,.128,0);g.add(s);mesh(new THREE.CylinderGeometry(.052,.052,.046,40),M[Mo.col],s,{r:[Math.PI/2,0,0]});
  for(const z of [-1,1])mesh(new THREE.TorusGeometry(.045,.0022,8,36),M.orange,s,{p:[0,0,z*.023]});p.spin=s;cable([[.502,.128,-.064],[.48,.16,-.07],[.46,.19,-.072]],.003,g)},
 fast(v){return v?[{p:[.46,.19,-.072],d:[0,0,-1],k:'plug'}]:[]}});
// ---- Fahrwerk hinten ----
def({id:'rarm',grp:'Fahrwerk hinten',name:'Schwinge hinten',rdir:[-.6,-.3,-1],focus:[-.4,.15,-.05],variants:ARMS,
 build(g,v){const mat=v==1?M.frame:M.orange;arm(-.29,.157,-.47,.128,.02,.019,-.055,mat,g,v==1?3:0);
  if(v==2){mesh(rbox(.03,.03,.014),M.frame,g,{p:[-.29,.157,.055]});arm(-.29,.157,-.47,.128,.02,.019,.055,mat,g)}
  mesh(new THREE.CylinderGeometry(.006,.006,v==2?.13:.03,12),M.steel,g,{p:[-.29,.157,v==2?0:-.055],r:[Math.PI/2,0,0]})},
 fast(v){const r=[{p:[-.29,.157,-.0635],d:[0,0,-1],k:'nut'}];if(v==2)r.push({p:[-.29,.157,.0635],d:[0,0,1],k:'nut'});return r}});
def({id:'rshock',grp:'Fahrwerk hinten',name:'Federbein hinten',mount:'rarm',rdir:[-.3,.3,-1],focus:[-.38,.18,-.08],variants:SHOCK,
 build(g,v){shock([-.338,.205,-.08],[-.416,.137,-.08],g,v)},
 fast(){return [{p:[-.338,.205,-.091],d:[0,0,-1],k:'screw'},{p:[-.416,.137,-.091],d:[0,0,-1],k:'screw'}]}});
def({id:'motor',grp:'Fahrwerk hinten',name:'Motor',mount:'rarm',rdir:[0,0,1],focus:[-.47,.13,0],variants:MOT,
 build(g,v,p){const Mo=MOT[v],s=new THREE.Group();s.position.set(-.47,.128,0);g.add(s);mesh(new THREE.CylinderGeometry(.058,.058,Mo.wid,48),M[Mo.col],s,{r:[Math.PI/2,0,0]});
  if(Mo.ring)for(const z of [-1,1])mesh(new THREE.TorusGeometry(.05,.0025,8,40),M.orange,s,{p:[0,0,z*Mo.wid/2]});
  if(Mo.fins)for(let i=0;i<12;i++){const a=i/12*Math.PI*2;mesh(new THREE.BoxGeometry(.012,.003,Mo.wid*.8),M.dsteel,s,{p:[Math.cos(a)*.059,Math.sin(a)*.059,0],r:[0,0,a]})}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;mesh(new THREE.CylinderGeometry(.0035,.0035,Mo.wid+.004,8),M.steel,s,{p:[Math.cos(a)*.045,Math.sin(a)*.045,0],r:[Math.PI/2,0,0]})}
  mesh(new THREE.CylinderGeometry(.0055,.0055,.13,12),M.steel,s,{r:[Math.PI/2,0,0]});p.spin=s;cable([[-.47,.128,-.064],[-.43,.14,-.068],[-.40,.15,-.07]],.003,g)},
 fast(){return [{p:[-.47,.128,-.0635],d:[0,0,-1],k:'nut'},{p:[-.40,.15,-.07],d:[0,0,-1],k:'plug'}]}});
def({id:'rwheel',grp:'Fahrwerk hinten',name:'Hinterreifen',mount:'motor',rdir:[0,0,1],focus:[-.47,.13,0],variants:TIRES,
 build(g,v,p){const s=new THREE.Group();s.position.set(-.47,.128,0);g.add(s);buildTire(s,v);mesh(new THREE.CylinderGeometry(.072,.072,.05,48,1,true),M.frameDS,s,{r:[Math.PI/2,0,0]});
  spokeDisk(-.04,s,0,.03);spokeDisk(.034,s,0,.03);p.spin=s},
 fast(){const r=[];for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3;r.push({p:[-.47+Math.cos(a)*.042,.128+Math.sin(a)*.042,.0385],d:[0,0,1],k:'screw'})}return r}});
def({id:'rfender',grp:'Fahrwerk hinten',name:'Kotflügel hinten',rdir:[-.4,1,0],focus:[-.5,.25,0],variants:RFEND,
 build(g,v){const F=RFEND[v];fender(-.47,.128,F.f[0],F.f[1],.145,.085,g);mesh(rbox(.05,.006,.06),M.frame,g,{p:[-.335,.226,0]});
  if(F.flap){const a=F.f[1]*D2R;mesh(new THREE.PlaneGeometry(.07,.07),M.rubber,g,{p:[-.47+.146*Math.cos(a),.128+.146*Math.sin(a)-.035,0],r:[0,Math.PI/2,0]})}},
 fast(){return [{p:[-.335,.229,.03],d:[0,1,0],k:'screw'},{p:[-.335,.229,-.03],d:[0,1,0],k:'screw'}]}});
def({id:'kick',grp:'Fahrwerk hinten',name:'Ständer',rdir:[0,-1,-1],focus:[-.15,.15,-.1],
 variants:[{n:'Korva Stock-Seitenständer',d:'Klappständer links.'},{n:'CNC-Alu-Ständer',d:'Flach gefräst, orange.'},{n:'Doppelständer',d:'Mittelständer, steht gerade.'}],
 build(g,v){if(v==2){for(const s of [1,-1])tube([-.2,.145,.07*s],[-.3,.145,.07*s],.006,M.dsteel,g);tube([-.3,.145,-.07],[-.3,.145,.07],.006,M.dsteel,g)}
  else if(v==1)mesh(rbox(.18,.006,.018,.002),M.orange,g,{p:[-.17,.147,-.096]});
  else{tube([-.08,.15,-.098],[-.26,.146,-.104],.007,M.frame,g);mesh(rbox(.03,.006,.02),M.rubber,g,{p:[-.265,.145,-.104]})}},
 fast(v){return v==2?[{p:[-.2,.145,.078],d:[0,0,1],k:'screw'},{p:[-.2,.145,-.078],d:[0,0,-1],k:'screw'}]:[{p:[-.08,.152,-.108],d:[0,0,-1],k:'screw'}]}});
// ---- Trittbrett ----
def({id:'deckmat',grp:'Trittbrett & Elektrik',name:'Trittbrett-Belag',rdir:[0,1,0],focus:[0,.22,0],
 variants:[{n:'Korva Stock-Gummimatte',d:'Profilierte Gummiauflage (geklebt).'},{n:'Jessup Griptape',d:'Schmirgelbelag, maximaler Halt.'},{n:'Carbon-Look',d:'Glänzend mit Klarlack.'}],
 build(g,v){if(v==0){mesh(new THREE.PlaneGeometry(.56,.165),M.rubber,g,{p:[-.005,.2153,0],r:[-Math.PI/2,0,0],cast:false});for(let i=0;i<34;i++)mesh(new THREE.BoxGeometry(.004,.003,.15),M.rubber,g,{p:[-.27+i*.0162,.2165,0]})}
  else mesh(new THREE.PlaneGeometry(.56,.165),v==1?M.grip:M.carbon,g,{p:[-.005,.2153,0],r:[-Math.PI/2,0,0],cast:false})},
 fast(){return []}});
def({id:'bodenwanne',grp:'Trittbrett & Elektrik',name:'Bodenwanne',rdir:[0,-1,0],focus:[0,.15,0],
 variants:[{n:'Korva Stock-Alu',d:'Original-Abdeckung.'},{n:'Carbon-Wanne',d:'Carbon-Look mit Klarlack.'}],
 build(g,v){mesh(rbox(.60,.006,.188,.002),v?M.carbon:M.frame,g,{p:[0,.147,0]})},
 fast(){const r=[];for(const x of [-.27,-.09,.09,.27])for(const z of [.075,-.075])r.push({p:[x,.144,z],d:[0,-1,0],k:'screw'});return r}});
def({id:'battery',grp:'Trittbrett & Elektrik',name:'Akku',rdir:[0,-1,0],focus:[-.1,.17,0],variants:BAT,
 build(g,v){const B=BAT[v],cx=-.29+B.L/2;mesh(new THREE.BoxGeometry(B.L,B.h,.15),M[B.mat],g,{p:[cx,.183,0]});
  mesh(new THREE.PlaneGeometry(.2,.05),STD({map:label(B.v+'V '+B.wh+'Wh','',512,128,'#e6eef6'),transparent:true,roughness:.6}),g,{p:[cx,.183-B.h/2-.0006,0],r:[Math.PI/2,0,0],cast:false});
  for(const f of [-.3,.3])mesh(new THREE.BoxGeometry(.02,.003,.16),M.dsteel,g,{p:[cx+f*B.L,.183-B.h/2-.002,0]})},
 fast(v){const B=BAT[v],cx=-.29+B.L/2,y=.183-B.h/2-.004;return [{p:[cx-.3*B.L,y,.072],d:[0,-1,0],k:'screw'},{p:[cx+.3*B.L,y,.072],d:[0,-1,0],k:'screw'},{p:[cx+B.L/2+.002,.183,-.05],d:[1,0,0],k:'plug'}]}});
def({id:'controller',grp:'Trittbrett & Elektrik',name:'Controller',rdir:[0,-1,0],focus:[.2,.17,0],variants:CT,
 build(g,v){const C=CT[v],L=C.L,m=M[C.mat],cx=.205;mesh(rbox(L,.026,.066),m,g,{p:[cx,.183,0]});
  for(let i=0;i<7;i++)mesh(new THREE.BoxGeometry(L*.9,.006,.003),m,g,{p:[cx,.167,-.027+i*.009]});
  for(const s of [1,-1])mesh(new THREE.BoxGeometry(.016,.003,.04),m,g,{p:[cx+s*(L/2+.007),.1695,0]});
  mesh(new THREE.PlaneGeometry(L*.8,.02),STD({map:label(C.n.replace(/\(.*\)/,''),'',512,96,'#111'),transparent:true}),g,{p:[cx,.1635,.02],r:[Math.PI/2,0,0],cast:false})},
 fast(v){const L=CT[v].L,cx=.205,x=cx-L/2-.012;return [{p:[cx+L/2+.009,.168,0],d:[0,-1,0],k:'screw'},{p:[cx-L/2-.009,.168,0],d:[0,-1,0],k:'screw'},{p:[x,.183,-.022],d:[-1,0,0],k:'plug'},{p:[x,.183,0],d:[-1,0,0],k:'plug'},{p:[x,.183,.022],d:[-1,0,0],k:'plug'}]}});

const parts={};
for(const d of P){const p=Object.assign({variant:0,present:true,fasteners:[],lastVariant:0,mount:null,broken:false,autoBack:false,paint:{main:null,accent:null}},d);p.group=new THREE.Group();p.group.userData.partId=p.id;ROOT.add(p.group);parts[p.id]=p}
const FRAMEP={id:'frame',name:'Rahmen',paint:{main:null,accent:null},group:FRAME};
const kidsOf=p=>P.map(d=>parts[d.id]).filter(q=>q.mount==p.id);

// ================= Lack (pro Teil) =================
const FIN=[['Glanz',.12,0,1],['Seidenmatt',.42,0,.3],['Matt',.85,0,0],['Metallic',.3,.75,.8],['Chrom',.05,1,0]];
function applyPaint(t){const cache=t.mc||(t.mc=new Map());t.group.traverse(o=>{if(!o.isMesh)return;const base=o.userData.base||o.material;if(!base.userData||!base.userData.role)return;o.userData.base=base;
  let c=cache.get(base);if(!c){c=base.clone();c.userData={role:base.userData.role};cache.set(base,c)}o.material=c;
  const pt=t.paint[base.userData.role],hadCC=c.clearcoat>0;c.copy(base);c.userData={role:base.userData.role};
  if(pt){c.color.set(pt.col);if(c.map&&base===M.carbon){c.map=null}const f=FIN[pt.fin];c.roughness=f[1];c.metalness=f[2];if('clearcoat' in c){c.clearcoat=f[3];c.clearcoatRoughness=.08}}
  if(hadCC!==(c.clearcoat>0))c.needsUpdate=true})}

// ================= Befestigungen =================
const TRAY=[];for(let r=0;r<7;r++)for(let c=0;c<9;c++)TRAY.push({p:V(-.33+c*.032,.935,-1.59+r*.026),used:null});
const KIND={screw:{t:.022,turns:5,ring:.009,n:'Schraube'},nut:{t:.03,turns:4,ring:.017,n:'Mutter'},plug:{t:.03,turns:0,ring:.014,n:'Stecker'}};
const ringMat=new THREE.MeshBasicMaterial({color:0xff6a13,transparent:true,opacity:.95,toneMapped:false}),ringMatO=new THREE.MeshBasicMaterial({color:0x3ddc84,transparent:true,opacity:.95,toneMapped:false}),hidM=new THREE.MeshBasicMaterial({visible:false});
const recessM=STD({color:0x050505,roughness:.6}),plugPin=STD({color:0xd8d8d8,roughness:.5});
function fastObj(k){const g=new THREE.Group();
 if(k=='screw'){mesh(new THREE.CylinderGeometry(.0055,.0055,.0045,24),M.dsteel,g,{p:[0,.00225,0]});mesh(new THREE.CylinderGeometry(.0026,.0026,.002,6),recessM,g,{p:[0,.0042,0]});mesh(new THREE.CylinderGeometry(.0025,.0025,.016,12),M.steel,g,{p:[0,-.008,0]})}
 else if(k=='nut'){mesh(new THREE.CylinderGeometry(.0105,.0105,.009,6),M.steel,g,{p:[0,.0045,0]});mesh(new THREE.CylinderGeometry(.013,.013,.0015,24),M.steel,g,{p:[0,.0008,0]})}
 else{mesh(new THREE.BoxGeometry(.012,.018,.01),M.plastic,g,{p:[0,.009,0]});mesh(new THREE.BoxGeometry(.008,.003,.006),plugPin,g,{p:[0,.0185,0]});mesh(new THREE.CylinderGeometry(.0025,.0025,.03,8),M.cable,g,{p:[0,.033,0]})}
 return g}
function makeFast(p,f,i){const d=V(...f.d).normalize(),home=V(...f.p),q=new THREE.Quaternion().setFromUnitVectors(Y,d),K=KIND[f.k];
 const F={part:p.id,k:f.k,home,d,q,state:'in',busy:false,idx:i,obj:fastObj(f.k)};
 F.ring=new THREE.Mesh(new THREE.TorusGeometry(K.ring,.0013,8,36),ringMat);F.ring.position.copy(home).addScaledVector(d,.002);F.ring.quaternion.setFromUnitVectors(V(0,0,1),d);F.ring.visible=false;F.ring.userData.noHit=1;ROOT.add(F.ring);
 F.proxy=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.015,K.ring*1.3),8,6),hidM);F.proxy.position.copy(home).addScaledVector(d,.004);F.proxy.userData={noHit:1,fast:F};ROOT.add(F.proxy);return F}
function placeIn(F){ROOT.add(F.obj);F.obj.position.copy(F.home);F.obj.quaternion.copy(F.q);F.state='in'}
function trayPut(F,instant){let s=TRAY.find(t=>!t.used)||TRAY[0];s.used=F;F.slot=s;const tq=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,Math.random()*3,0));
 if(instant){scene.add(F.obj);F.obj.position.copy(s.p);F.obj.quaternion.copy(tq);return}
 scene.attach(F.obj);const p0=F.obj.position.clone(),q0=F.obj.quaternion.clone();tween(.55,e=>{F.obj.position.lerpVectors(p0,s.p,e);F.obj.position.y+=Math.sin(e*Math.PI)*.25;F.obj.quaternion.slerpQuaternions(q0,tq,e)})}
function freeSlot(F){if(F.slot){F.slot.used=null;F.slot=null}}
function setFasteners(p,stateIn){for(const F of p.fasteners){freeSlot(F);if(F.obj.parent)F.obj.parent.remove(F.obj);ROOT.remove(F.ring,F.proxy)}
 p.fasteners=p.fast(p.variant).map((f,i)=>makeFast(p,f,i));for(const F of p.fasteners){if(stateIn)placeIn(F);else{F.state='out';trayPut(F,true)}}}

// ================= Tweens / Sound =================
const tweens=[];const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;function tween(dur,fn,done){tweens.push({t:0,dur,fn,done})}
let AC=null,noiseBuf=null;
function audio(){if(AC){if(AC.state=='suspended')AC.resume();return AC}try{AC=new (window.AudioContext||window.webkitAudioContext)();noiseBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(e){AC=null}return AC}
function clicks(n,dur,freq=3000,vol=.25){if(!AC)return;const t0=AC.currentTime;for(let i=0;i<n;i++){const s=AC.createBufferSource();s.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type='highpass';f.frequency.value=freq;const g=AC.createGain();const t=t0+i*dur/n;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.025);s.connect(f).connect(g).connect(AC.destination);s.start(t,Math.random(),.03)}}
// Motor-Synth: Klang hängt von der Ansteuerung ab (Sinus/FOC leise & sauber, Rechteck/BLDC rau & surrend)
function motorSynth(){audio();if(!AC)return null;const out=AC.createGain();out.gain.value=0;out.connect(AC.destination);
 const o1=AC.createOscillator(),o2=AC.createOscillator(),o3=AC.createOscillator(),g1=AC.createGain(),g2=AC.createGain(),g3=AC.createGain(),bp=AC.createBiquadFilter();bp.type='lowpass';bp.frequency.value=3000;
 o1.connect(g1).connect(bp);o2.connect(g2).connect(bp);o3.connect(g3).connect(out);bp.connect(out);
 const n=AC.createBufferSource();n.buffer=noiseBuf;n.loop=true;const nf=AC.createBiquadFilter();nf.type='lowpass';nf.frequency.value=180;const ng=AC.createGain();ng.gain.value=0;n.connect(nf).connect(ng).connect(AC.destination);
 o1.start();o2.start();o3.start();n.start();
 return {set(rpm,load,mode,on){const t=AC.currentTime,fe=Math.max(20,rpm/60*15),L=Math.min(1,Math.abs(load));
  if(mode=='sine'||mode=='foc'){o1.type='sine';o2.type='triangle';o3.type='sine';o1.frequency.setTargetAtTime(fe*2,t,.03);o2.frequency.setTargetAtTime(fe*6,t,.03);o3.frequency.setTargetAtTime(mode=='foc'?7800+L*1500:30,t,.05);
   g1.gain.setTargetAtTime(.5,t,.05);g2.gain.setTargetAtTime(.12+L*.15,t,.05);g3.gain.setTargetAtTime(mode=='foc'?.015*L:0,t,.05);bp.frequency.setTargetAtTime(1800,t,.05);out.gain.setTargetAtTime(on?(.035+.09*L)*(rpm>5?1:.3):0,t,.05)}
  else{o1.type='square';o2.type='sawtooth';o3.type='square';o1.frequency.setTargetAtTime(fe*2,t,.02);o2.frequency.setTargetAtTime(fe*6,t,.02);o3.frequency.setTargetAtTime(fe*12,t,.02);
   g1.gain.setTargetAtTime(.35,t,.05);g2.gain.setTargetAtTime(.25+L*.3,t,.05);g3.gain.setTargetAtTime(.05*L,t,.05);bp.frequency.setTargetAtTime(2600+L*2000,t,.05);out.gain.setTargetAtTime(on?(.05+.14*L)*(rpm>5?1:.3):0,t,.05)}
  ng.gain.setTargetAtTime(on?Math.min(.08,rpm/900*.06):0,t,.1)},stop(){out.gain.setTargetAtTime(0,AC.currentTime,.05);ng.gain.setTargetAtTime(0,AC.currentTime,.05)}}}

// ================= Konfiguration (VESC & Co.) =================
const VDEF={motorMax:40,motorBrake:-30,absMax:120,battMax:20,battRegen:-8,erpm:15000,fw:0,mode:'foc',polePairs:15,curve:'linear',tempCtrl:80,tempMotor:100,cutStart:42,cutEnd:40,wheel:255,dutyMax:95};
const CFG={vesc:Object.assign({},VDEF),china:{wave:'square',limit:25,start:'normal'},stock:{wave:'sine',limit:20},ride:{free:false,police:true,fp:{y:0,p:-.5}},tune:null,cfw:{unlocked:{},files:[],flashed:null}};
const TDEF={voice:'eleven',fx:'an',steer:'normal',pf:2.5,pr:2.5,sf:'mittel',sr:'mittel',drive:'dual',launch:'normal',regen:'mittel',cruise:'aus',head:'auto',unit:'kmh',ws:'normal',smoke:'an',sfeel:'stark',shake:'aus',brk:'stark',wear:'normal',ins:'bodenlos',haters:'an',honk:'an',races:'an',traffic:'normal',forest:'dicht',vvol:1,led:{col:'#00e5ff',mode:'static',bright:.8}};CFG.tune=JSON.parse(JSON.stringify(TDEF));
function snap(){return JSON.parse(JSON.stringify({model:MODELS[curModel].id,cfg:CFG,parts:P.map(d=>({id:d.id,v:parts[d.id].variant,pr:parts[d.id].present,paint:parts[d.id].paint,b:parts[d.id].broken,w:+(parts[d.id].wear||0).toFixed(4)})),frame:FRAMEP.paint}))}
function save(){try{const s=snap();localStorage.setItem('s5cfg',JSON.stringify(s));localStorage.setItem('s5m_'+MODELS[curModel].id,JSON.stringify(s));localStorage.setItem('s5cfw',JSON.stringify(CFG.cfw))}catch(e){}}
const modelSave=id=>{try{return JSON.parse(localStorage.getItem('s5m_'+id)||'null')}catch(e){return null}};
function useCfg(s){if(!s||!s.cfg)return;Object.assign(CFG.vesc,s.cfg.vesc||{});Object.assign(CFG.china,s.cfg.china||{});Object.assign(CFG.stock,s.cfg.stock||{});{let g=null;try{g=JSON.parse(localStorage.getItem('s5cfw')||'null')}catch(e){}if(g)s.cfg.cfw=g}if(s.cfg.cfw){CFG.cfw.bricked=s.cfg.cfw.bricked||{};CFG.cfw.unlocked=s.cfg.cfw.unlocked||{};CFG.cfw.files=s.cfg.cfw.files||[];CFG.cfw.flashed=s.cfg.cfw.flashed||null}if(s.cfg.tune)Object.assign(CFG.tune,JSON.parse(JSON.stringify(TDEF)),s.cfg.tune,{led:Object.assign({},TDEF.led,s.cfg.tune.led||{})});if(s.cfg.ride){CFG.ride.free=!!s.cfg.ride.free;CFG.ride.police=s.cfg.ride.police!==false;if(s.cfg.ride.fp)Object.assign(CFG.ride.fp,s.cfg.ride.fp)}}
function loadSaved(){try{const s=JSON.parse(localStorage.getItem('s5cfg')||'null');if(!s)return null;useCfg(s);return s}catch(e){return null}}
const wave=()=>{const C=CT[parts.controller.variant];return C.type=='vesc'?CFG.vesc.mode:C.cap?CFG.stock.wave:CFG.china.wave};

// Fahrphysik-Kennzahlen aus dem aktuellen Aufbau
function spec(){const C=CT[parts.controller.variant],B=BAT[parts.battery.variant],Mo=MOT[parts.motor.variant],T=TIRES[parts.rwheel.variant],TF=TIRES[parts.fwheel.variant],tu=CFG.tune;
 let phA,battA,cap,fwA=0,erpm=Infinity;
 if(C.type=='vesc'){const c=CFG.vesc;phA=c.motorMax;battA=c.battMax;fwA=c.fw;erpm=c.erpm;cap=0}
 else{phA=C.phA;battA=C.battA;cap=C.cap?CFG.stock.limit:(CFG.china.limit||0);if(cap>=60)cap=0}
 const cf=CFG.cfw.flashed&&CFG.cfw.flashed.model===MODELS[curModel].id&&parts.controller.present?CFG.cfw.flashed:null;if(cf){phA=cf.phase;battA=cf.batt;cap=0;erpm=Infinity}
 const fm=parts.fmotor.present&&parts.fmotor.variant>0?MOT[parts.fmotor.variant]:null,frontOK=!C.cap;let drive=tu.drive;if(!fm||!frontOK)drive='rear';
 const V=B.v,kt=60/(2*Math.PI*Mo.kv),ktF=fm?60/(2*Math.PI*fm.kv):0,r=.128,nl=kv=>kv*V*(1+fwA/120)*2*Math.PI*r/60,erpmV=erpm/CFG.vesc.polePairs/60*2*Math.PI*r;
 const kvs=[];if(drive!='front')kvs.push(Mo.kv);if(drive!='rear')kvs.push(fm.kv);
 let vmax=Math.min(Math.min(...kvs.map(nl))*.92,erpmV);if(cap)vmax=Math.min(vmax,cap/3.6);vmax*=T.vf;if(cf)vmax=cf.fw==='an'?cf.top/3.6:Math.min(cf.top/3.6,vmax);
 const dual=drive=='dual',battEff=battA*(dual&&C.type=='vesc'?2:1);
 const kg=22.1+B.kg+Mo.kg+(fm?fm.kg:0)+(parts.handlebar.variant==1?.3:0);
 const pw=cf?Math.round(cf.kw*1000):Math.round(Math.min(battEff*V,phA*V*.9*(dual?2:1)));
 const pm=(tu.pf+tu.pr)/2,gripMul=1+(2.5-pm)*.12,rollMul=1+(2.5-pm)*.35;
 const range=Math.round(B.wh/(11.5*Math.pow(Math.max(pw,300)/600,.25))*(T.rf+TF.rf)/2/rollMul);
 return {cf,pwCap:cf?cf.kw*1000:0,C,B,Mo,fm,T,TF,phA,battA:battEff,fwA,V,kt,ktF,drive,frontOK,vmax,kg,pw,range,gripMul,rollMul,brakeDec:parts.fbrake.present?parts.fbrake.variants[parts.fbrake.variant].dec:3.2,
  hwOver:!cf&&C.type=='vesc'&&(CFG.vesc.motorMax>C.hwPh||CFG.vesc.battMax>C.hwBatt),battOver:!cf&&battEff>B.maxA,wave:wave()}}

// ================= Zustand =================
let mode='screw',sel=null,flipped=false,power=false,busy=false,speed=0,gas=false,paintSel=null;
const isMounted=p=>p.present&&p.fasteners.every(F=>F.state=='in');
function status(p){if(p.broken)return ['Defekt','b'];if(!p.present)return ['Ausgebaut','x'];if(!p.fasteners.length)return ['Montiert',''];const o=p.fasteners.filter(F=>F.state=='out').length;if(!o)return ['Montiert',''];if(o==p.fasteners.length)return ['Lose','w'];return [`Gelöst ${o}/${p.fasteners.length}`,'w']}
function toast(t,err){const e=$('toast');e.textContent=t;e.className=err?'on err':'on';clearTimeout(toast.h);toast.h=setTimeout(()=>e.className='',err?3400:2400)}
function canTighten(p){if(p.mount&&!parts[p.mount].present){toast(`Erst ${parts[p.mount].name} einsetzen – sonst hängt das in der Luft.`,1);return false}return true}

function fastClick(F){const p=parts[F.part];if(sel!==p)select(p,false);if(F.busy||busy)return;audio();const K=KIND[F.k];
 if(F.state=='in'){F.busy=true;clicks(K.turns?K.turns*3:1,K.turns?.8:.05,F.k=='nut'?1800:3200);
  tween(K.turns?.8:.35,e=>{F.obj.position.copy(F.home).addScaledVector(F.d,K.t*e);F.obj.quaternion.copy(F.q).multiply(new THREE.Quaternion().setFromAxisAngle(Y,-K.turns*Math.PI*2*e))},()=>{F.state='out';trayPut(F);setTimeout(()=>{F.busy=false;ui()},560);ui();save()})}
 else{if(!p.present||!canTighten(p))return;F.busy=true;freeSlot(F);ROOT.updateMatrixWorld(true);
  const tgt=F.home.clone().addScaledVector(F.d,K.t),wp=ROOT.localToWorld(tgt.clone()),wq=ROOT.getWorldQuaternion(new THREE.Quaternion()).multiply(F.q);
  scene.attach(F.obj);const p0=F.obj.position.clone(),q0=F.obj.quaternion.clone();
  tween(.5,e=>{F.obj.position.lerpVectors(p0,wp,e);F.obj.position.y+=Math.sin(e*Math.PI)*.25;F.obj.quaternion.slerpQuaternions(q0,wq,e)},()=>{ROOT.add(F.obj);clicks(K.turns?K.turns*3:1,K.turns?.8:.05,F.k=='nut'?1800:3200);
   tween(K.turns?.8:.35,e=>{F.obj.position.copy(F.home).addScaledVector(F.d,K.t*(1-e));F.obj.quaternion.copy(F.q).multiply(new THREE.Quaternion().setFromAxisAngle(Y,-K.turns*Math.PI*2*(1-e)))},()=>{F.state='in';F.busy=false;placeIn(F);if(isMounted(p))toast(`${p.name} sitzt fest.`);ui();save()})})}}
function allKids(p){const r=[];for(const k of kidsOf(p))if(k.present){r.push(k);r.push(...allKids(k))}return r}
function dropPart(p){if(!p||!p.present)return;const kids=allKids(p);for(const q of [p,...kids]){q.group.visible=false;q.group.position.set(0,0,0);q.present=false;q.lastVariant=q.variant;q.autoBack=q!==p;for(const F of q.fasteners)if(F.state=='in'){F.state='out';trayPut(F,true)}}save()}
const looseOf=p=>p&&p.present&&p.fasteners.length?p.fasteners.filter(F=>F.state=='out').length/p.fasteners.length:0;
// Sturzschäden: Kratzer im Lack + kaputte Teile
let DMG=0;try{DMG=+localStorage.getItem('s5dmg_'+(MODELS[curModel]||{}).id)||0}catch(e){}
function applyDamage(){ROOT.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(!m||!m.isMeshStandardMaterial)return;const role=(o.userData.base||m).userData&&(o.userData.base||m).userData.role;if(!role)return;
 if(!m.userData.dmg0)m.userData.dmg0={r:m.roughness,c:m.color.clone()};const b=m.userData.dmg0;m.roughness=Math.min(1,b.r+DMG*.55);m.color.copy(b.c).lerp(new THREE.Color(0x8a8a86),DMG*.35)})}
function addDamage(a){DMG=Math.min(1,DMG+a);try{localStorage.setItem('s5dmg_'+MODELS[curModel].id,DMG)}catch(e){}applyDamage()}
function breakPart(id){const p=parts[id];if(p&&p.present&&!p.broken){p.broken=true;save();return p.name}return null}
function removePart(p){if(busy)return;if(!p.present||p.fasteners.some(F=>F.state=='in'||F.busy)){toast('Erst alle Schrauben und Stecker lösen.',1);return}
 audio();busy=true;const d=V(...p.rdir).normalize(),kids=allKids(p);clicks(1,.05,300,.5);
 tween(.6,e=>{for(const q of [p,...kids])q.group.position.copy(d).multiplyScalar(.45*e)},()=>{
  for(const q of [p,...kids]){q.group.visible=false;q.group.position.set(0,0,0);q.present=false;q.lastVariant=q.variant;q.autoBack=q!==p;if(q!==p)for(const F of q.fasteners)if(F.state=='in'){F.state='out';trayPut(F,true)}}
  busy=false;toast(kids.length?`${p.name} ab – ${kids.map(q=>q.name).join(', ')} hängen noch dran und kommen auf das neue Teil.`:`${p.name} ausgebaut. Wähle rechts ein Ersatzteil.`);ui();save()})}
function buildPart(p){clear(p.group);p.scr=null;p.spin=null;p.lights=[];p.group.position.set(0,0,0);p.group.quaternion.identity();p.group.visible=true;p.build(p.group,p.variant,p);p.group.traverse(o=>{o.userData.partId=p.id});p.mc=null;applyPaint(p)}
function installInstant(q,v,tight){q.variant=v;buildPart(q);q.present=true;q.broken=false;setFasteners(q,tight)}
function installPart(p,v){if(busy)return;if(p.present){toast('Das Teil ist noch eingebaut.',1);return}if(!canTighten(p))return;audio();busy=true;
 p.wear=0;installInstant(p,v,false);const d=V(...p.rdir).normalize();p.group.position.copy(d).multiplyScalar(.45);
 tween(.6,e=>{p.group.position.copy(d).multiplyScalar(.45*(1-e))},()=>{busy=false;clicks(1,.05,300,.5);
  const back=[];const rec=q=>{for(const k of kidsOf(q))if(!k.present&&k.autoBack){installInstant(k,k.lastVariant,true);k.autoBack=false;back.push(k.name);rec(k)}};rec(p);
  toast(`${p.variants[v].n} eingesetzt – jetzt festschrauben.`+(back.length?` (${back.join(', ')} wieder dran)`:''));ui();save()});ui()}

// ================= Kamera =================
function camTo(tgt,dist){const dir=camera.position.clone().sub(controls.target).normalize();if(dir.y<.2)dir.y=.2;dir.normalize();const c0=camera.position.clone(),t0=controls.target.clone(),c1=tgt.clone().addScaledVector(dir,dist);
 tween(.8,e=>{controls.target.lerpVectors(t0,tgt,e);camera.position.lerpVectors(c0,c1,e)})}
function focusOn(p){ROOT.updateMatrixWorld(true);const t=ROOT.localToWorld(V(...p.focus)),cur=camera.position.distanceTo(controls.target);camTo(t,Math.min(Math.max(cur,1.1),2.6))}
function select(p,focus=true){sel=p;if(p&&focus)focusOn(p);ui()}
$('home').onclick=()=>{const c0=camera.position.clone(),t0=controls.target.clone();tween(.8,e=>{camera.position.lerpVectors(c0,HOMEPOS,e);controls.target.lerpVectors(t0,HOMETGT,e)})};
const zoom=f=>{const d=camera.position.clone().sub(controls.target),L=THREE.MathUtils.clamp(d.length()*f,controls.minDistance,controls.maxDistance);const c0=camera.position.clone(),c1=controls.target.clone().add(d.setLength(L));tween(.3,e=>camera.position.lerpVectors(c0,c1,e))};
$('zin').onclick=()=>zoom(.75);$('zout').onclick=()=>zoom(1.35);
// Updates (nur in der Desktop-App)
if(VER){const ub=$('upd');ub.style.display='';let force=false,ft=0;
 ub.onclick=async()=>{if(ub.disabled)return;ub.disabled=true;const was=ub.textContent;ub.textContent=force?'Installiere …':'Suche …';
  try{const r=await fetch('/__update'+(force?'?force=1':''),{cache:'no-store'});if(r.status==404){toast('Diese App-Version kann das noch nicht – einmal neu bauen (build.bat).',1);return}
   const j=await r.json();if(j.updated){toast('Version '+j.updated+' installiert – lade neu …');setTimeout(()=>location.href='/?v='+encodeURIComponent(j.updated)+'&updated='+encodeURIComponent(j.updated),900);return}
   if(!j.ok){toast('Update fehlgeschlagen: '+(j.error||'unbekannt'),1);return}
   if(force){toast('Neu installieren hat nicht geklappt – kein Internet?',1);return}
   toast('Du hast schon die neueste Version (v'+j.version+'). Nochmal klicken = neu installieren.');force=true;clearTimeout(ft);ft=setTimeout(()=>{force=false;ub.textContent='Updates'},8000);ub.disabled=false;ub.textContent='Neu installieren';return}
  catch(e){toast('Keine Verbindung zum Update-Dienst.',1)}finally{if(ub.textContent!=='Neu installieren'){ub.disabled=false;ub.textContent=force?'Neu installieren':'Updates'}}}}
$('qual').onclick=()=>{qi=(qi+1)%QUAL.length;applyQuality();if(APP.rideBuilt)toast('Bäume und Gras ändern sich nach einem Neustart der App.')};

// ================= Umdrehen / Strom =================
$('flip').onclick=()=>{if(busy)return;if(P.some(d=>parts[d.id].fasteners.some(F=>F.busy)))return;audio();busy=true;const a0=flipped?Math.PI:0,a1=flipped?0:Math.PI,y0=flipped?(1.152+(H_()-1.1))*ROOT.scale.y:0,y1=flipped?0:(1.152+(H_()-1.1))*ROOT.scale.y;
 const t0=controls.target.clone(),t1=V(0,.55,0);
 tween(1.4,e=>{ROOT.rotation.x=a0+(a1-a0)*e;ROOT.position.y=y0+(y1-y0)*e+Math.sin(e*Math.PI)*.45;controls.target.lerpVectors(t0,t1,e)},()=>{flipped=!flipped;busy=false;clicks(1,.05,200,.6);$('flip').classList.toggle('on',flipped);$('flip').textContent=flipped?'Hinstellen':'Umdrehen';toast(flipped?'Roller liegt auf dem Lenker – Unterseite ist frei.':'Roller steht wieder.');ui()})};
const headSpot=new THREE.SpotLight(0xfff3dc,0,0,.5,.55,2);headSpot.position.set(.42,.86,0);headSpot.target.position.set(1.6,.35,0);ROOT.add(headSpot,headSpot.target);
const elecOn=()=>power&&parts.battery.present&&!parts.battery.broken;
const bricked=()=>!!((CFG.cfw.bricked||{})[MODELS[curModel].id]);
const ctrlOn=()=>elecOn()&&parts.controller.present&&!parts.controller.broken&&!bricked();
function setPower(on){power=on;$('power').classList.toggle('on',on);$('power').textContent=on?'Ausschalten':'Einschalten';
 if(on){audio();clicks(2,.15,2500,.3);if(!parts.battery.present)toast('Kein Akku drin – da passiert nichts.',1);else if(!ctrlOn())toast('An – aber ohne Controller läuft nur das Licht.',1);else toast('An. Leertaste halten = Gas (Hinterrad dreht).')}drawScreen()}
$('power').onclick=()=>setPower(!power);
function drawScreen(){const p=parts.display;if(!p.present||!p.scr)return;const {c,ctx:g,t,sm,v}=p.scr,W=c.width,H=c.height,on=ctrlOn();sm.emissiveIntensity=on?1.2:0;
 g.fillStyle='#050607';g.fillRect(0,0,W,H);
 if(!on){const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'rgba(255,255,255,.07)');gr.addColorStop(.5,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);t.needsUpdate=true;return}
 const MPH=CFG.tune.unit=='mph',U=MPH?'mph':'km/h',sp=Math.round(speed*(MPH?2.237:3.6)),bat=Math.round((APP.batt??1)*100);g.textAlign='center';g.textBaseline='middle';
 if(v==0){g.fillStyle='#0d1619';g.fillRect(0,0,W,H);g.fillStyle='#e8f6f4';g.font='700 92px Outfit,sans-serif';g.fillText(sp,W/2,H*.5);g.font='500 20px Inter,sans-serif';g.fillText(U,W/2,H*.85);for(let i=0;i<5;i++){g.fillStyle=i<bat/20?'#3ddc84':'#22302c';g.fillRect(14+i*14,14,10,22)}g.fillStyle='#ff6a13';g.font='700 24px Outfit';g.fillText('3',W-24,26)}
 else if(v==1){g.fillStyle='#0a0b10';g.fillRect(0,0,W,H);const m=Math.max(20,spec().vmax*3.6);g.lineWidth=12;g.strokeStyle='#22252c';g.beginPath();g.arc(W/2,H*.78,92,Math.PI,2*Math.PI);g.stroke();g.strokeStyle='#ff6a13';g.beginPath();g.arc(W/2,H*.78,92,Math.PI,Math.PI+Math.PI*Math.min(1,sp/m));g.stroke();g.fillStyle='#fff';g.font='700 64px Outfit';g.fillText(sp,W/2,H*.62);g.font='16px Inter';g.fillStyle='#9aa1ab';g.fillText(U+' · Akku '+bat+' %',W/2,H*.9)}
 else{g.fillStyle='#08090b';g.beginPath();g.arc(W/2,H/2,W/2,0,7);g.fill();g.strokeStyle='#3ddc84';g.lineWidth=10;g.beginPath();g.arc(W/2,H/2,W/2-14,-Math.PI/2,-Math.PI/2+Math.PI*2*bat/100);g.stroke();g.fillStyle='#fff';g.font='700 96px Outfit';g.fillText(sp,W/2,H/2);g.font='20px Inter';g.fillText(U,W/2,H*.75)}
 t.needsUpdate=true}

// ================= UI =================
const COLORS=[['#ff5a06','Stock-Orange'],['#141518','Schwarz'],['#f2f2f0','Weiß'],['#c4161c','Rot'],['#1f5fd6','Blau'],['#1fa34a','Grün'],['#f7c400','Gelb'],['#ff3d9a','Pink'],['#7d3cff','Lila'],['#8a8f96','Grau'],['#00c2d6','Türkis'],['#b08d57','Bronze']];
let paintUI={col:'#ff5a06',fin:0,area:'main'};
let statsMin=true;try{statsMin=localStorage.getItem('s5stats')!=='open'}catch(e){}
function stats(){const s=spec();$('stats').classList.toggle('min',statsMin);$('stats').innerHTML=`<button class="sth" id="stt" aria-expanded="${!statsMin}"><span>Werte ${statsMin?'▸':'▾'}</span><b>${Math.round(s.vmax*3.6)} km/h · ${s.pw} W</b></button><div class="sd"><div><span>Höchstgeschw.</span><b>${Math.round(s.vmax*3.6)} km/h</b></div><div><span>Spitzenleistung</span><b>${s.pw} W</b></div><div><span>Akku</span><b>${s.V} V · ${s.B.wh} Wh</b></div><div><span>Reichweite ca.</span><b>${s.range} km</b></div><div><span>Gewicht</span><b>${s.kg.toFixed(1)} kg</b></div>${[['fwheel','Vorderreifen'],['rwheel','Hinterreifen'],['fbrake','Bremse']].map(([id,n])=>{const q=parts[id];if(!q.present)return '';const w=Math.round(Math.min(1,q.wear||0)*100);return `<div><span>Verschleiß ${n}</span><b style="color:${w>80?'#ff5a4a':w>50?'#ffb020':'inherit'}">${w} %</b></div>`}).join('')}${DMG>.01?`<div><span>Lackschäden</span><b style="color:#ffb020">${Math.round(DMG*100)} % <button id="polish" style="margin-left:6px;font:600 11px inherit;padding:2px 8px;border-radius:6px;border:1px solid #555;background:#222;color:#eee;cursor:pointer">Polieren</button></b></div>`:''}${(()=>{const l=P.map(d=>parts[d.id]).filter(q=>looseOf(q)>0);return l.length?`<div><span>Nicht fest</span><b style="color:#ffb020">${l.length} Teil${l.length>1?'e':''}</b></div>`:''})()}${s.cf?`<div><span>Firmware</span><b style="color:#2ee6d6">CFW ${s.cf.top} km/h</b></div>`:''}<div><span>Antrieb</span><b>${s.drive=='dual'?'Dual (Allrad)':s.drive=='front'?'Vorne':'Hinten'}</b></div><div><span>Ansteuerung</span><b>${{sine:'Sinus',square:'Rechteck',foc:'FOC (Sinus)',bldc:'BLDC (Rechteck)'}[s.wave]}</b></div>${s.vmax*3.6>20.5?'<span class="n">Über 20 km/h: nur auf Privatgelände.</span>':''}${s.fm&&!s.frontOK?'<span class="n" style="color:var(--warn)">Der Stock-Controller kann den Frontmotor nicht ansteuern.</span>':''}${s.battOver?'<span class="n" style="color:var(--warn)">Akkustrom über dem, was der Akku kann – er wird heiß.</span>':''}</div>`}
$('stats').addEventListener('click',e=>{if(e.target.closest('#polish')){DMG=0;try{localStorage.setItem('s5dmg_'+MODELS[curModel].id,0)}catch(x){}applyDamage();toast('Lack poliert – wie neu!');stats();return}if(e.target.closest('#stt')){statsMin=!statsMin;try{localStorage.setItem('s5stats',statsMin?'min':'open')}catch(x){}stats()}});
function ui(){const grps=[...new Set(P.map(d=>d.grp))];
 $('plist').innerHTML=grps.map(g=>`<div class="grp">${g}</div><div class="pl">${P.filter(d=>d.grp==g).map(d=>{const p=parts[d.id],[s,c]=status(p);const on=mode=='paint'?paintSel===p:sel===p;return `<button class="pi ${on?'sel':''}" data-p="${p.id}"><b>${p.name}</b><i class="pill ${c}">${s}</i><span>${p.present?p.variants[p.variant].n:'—'}${p.present&&(p.wear||0)>.02?` · <b style="color:${p.wear>.8?'#ff5a4a':p.wear>.5?'#ffb020':'#9aa1ab'}">${Math.round(Math.min(1,p.wear)*100)} % abgenutzt</b>`:''}</span></button>`}).join('')}</div>`).join('')
  +(mode=='paint'?`<div class="grp">Rahmen</div><div class="pl"><button class="pi ${paintSel===FRAMEP?'sel':''}" data-p="frame"><b>Rahmen & Trittbrett</b><i class="pill">Lack</i><span>Deck, Hals, Heck</span></button></div>`:'');
 stats();
 if(mode=='paint'){const t=paintSel;
  $('side').innerHTML=`<h2>Lackieren</h2>${t?`<p class="v">Gewählt: <b>${t.name}</b></p>`:'<p class="v">Klick ein Teil am Roller oder links in der Liste an.</p>'}
  <label class="l">Bereich</label><div class="row"><button class="btn ${paintUI.area=='main'?'on':''}" data-area="main">Grundfarbe</button><button class="btn ${paintUI.area=='accent'?'on':''}" data-area="accent">Akzente (Orange)</button></div>
  <label class="l">Farbe</label><div class="sw">${COLORS.map(([c,n])=>`<button title="${n}" aria-label="${n}" data-col="${c}" class="${paintUI.col==c?'on':''}" style="background:${c}"></button>`).join('')}</div>
  <input type="color" id="cc" value="${paintUI.col}" aria-label="Eigene Farbe">
  <label class="l">Finish</label><div class="row">${FIN.map((f,i)=>`<button class="btn ${paintUI.fin==i?'on':''}" data-fin="${i}">${f[0]}</button>`).join('')}</div>
  <button class="btn on wide" id="doPaint" ${t?'':'disabled'} style="margin-top:10px">Lackieren${t?': '+t.name:''}</button>
  <div class="row"><button class="btn" id="paintAll">Alle Teile</button><button class="btn" id="unpaint" ${t?'':'disabled'}>Original</button><button class="btn" id="unpaintAll">Alles original</button></div>
  <p>„Grundfarbe“ färbt die schwarzen Flächen, „Akzente“ die orangen (Schwingen, Federn …).</p>`;return}
 if(!sel){$('side').innerHTML=`<h2>Werkstatt</h2><p class="v">Dein S5 steht komplett Stock auf der Matte.</p><p>Klick ein Teil am Roller oder links in der Liste an. Orange Ringe = lösen, grüne Ringe = festziehen. Gelöste Schrauben landen in der Schale auf der Werkbank.</p><p>Keine Sperren: Du kannst alles jederzeit abschrauben und einschalten. Was fehlt, funktioniert dann halt nicht.</p><p>Mit „Fahren ▸“ geht's raus auf die Map – mit genau diesem Aufbau.</p>`;return}
 const p=sel,[s]=status(p);let h=`<h2>${p.name}</h2><p class="v">${p.present?p.variants[p.variant].n:'Ausgebaut'} · ${s}</p>`;
 if(p.id=='controller'&&p.present){h+=bricked()?'<p style="color:var(--bad)">💀 Controller gebrickt – Bluetooth-Flash abgebrochen. Nur ein ST-Link kann ihn retten.</p>':'';h+=`<button class="btn wide" id="stlink" style="margin-bottom:6px">🔌 ST-Link anschließen</button>`;}
 if(p.id=='controller'&&p.present){const C=CT[p.variant];h+=C.type=='vesc'?`<button class="btn go wide" id="openVesc">VESC Tool öffnen</button>`:`<button class="btn wide" id="openChina">Controller-Einstellungen</button>`}
 if(p.broken)h+=`<p style="color:var(--bad)">Defekt (überhitzt). Ausbauen und ein neues Teil einsetzen.</p>`;
 if(p.present){const o=p.fasteners.filter(F=>F.state=='out').length;
  if(!p.fasteners.length)h+=`<p>Nur aufgesteckt bzw. geklebt – keine Schrauben.</p><button class="btn on wide" id="rm">Teil abnehmen</button>`;
  else{h+=`<ul class="fl">${p.fasteners.map((F,i)=>`<li><button data-f="${i}"><span><i class="dot ${F.state=='out'?'o':''}"></i>${KIND[F.k].n} ${i+1}</span><span>${F.state=='in'?(F.k=='plug'?'abziehen':'lösen'):(F.k=='plug'?'einstecken':'festziehen')}</span></button></li>`).join('')}</ul>`;
   h+=o==p.fasteners.length?`<button class="btn on wide" id="rm">Teil abnehmen</button><p>Oder wieder festziehen: grüne Ringe anklicken.</p>`:`<p>${o?'Weiter lösen – oder grüne Ringe anklicken, um wieder festzuziehen.':'Klick die orange markierten Befestigungen am Roller an.'}</p>`}
  const k=kidsOf(p).filter(q=>q.present);if(k.length)h+=`<p>Hängt mit dran: ${k.map(q=>q.name).join(', ')} – wird beim Tausch automatisch umgesetzt.</p>`}
 else h+=`<p>Wähle ein Teil zum Einbauen. Danach alle Befestigungen festziehen.</p><div class="cards">${p.variants.map((v,i)=>`<div class="card ${i==p.lastVariant?'cur':''}"><h3>${v.n}</h3><p>${v.d}${i==p.lastVariant?' · gerade ausgebaut':''}</p><button class="btn wide" data-ins="${i}">Einbauen</button></div>`).join('')}</div>`;
 $('side').innerHTML=h}
function doPaint(t,clearIt){if(!t)return;t.paint[paintUI.area]=clearIt?null:{col:paintUI.col,fin:paintUI.fin};applyPaint(t);if(t===FRAMEP)applyPaint(FRAMEP);save()}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;audio();
 if(t.dataset.mode){mode=t.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b===t));setMode();ui()}
 else if(t.dataset.p){const p=t.dataset.p=='frame'?FRAMEP:parts[t.dataset.p];if(mode=='paint'){paintSel=p;ui()}else select(p)}
 else if(t.dataset.f&&sel)fastClick(sel.fasteners[+t.dataset.f]);
 else if(t.id=='rm'&&sel)removePart(sel);
 else if(t.dataset.ins&&sel)installPart(sel,+t.dataset.ins);
 else if(t.dataset.area){paintUI.area=t.dataset.area;ui()}else if(t.dataset.col){paintUI.col=t.dataset.col;ui()}else if(t.dataset.fin){paintUI.fin=+t.dataset.fin;ui()}
 else if(t.id=='doPaint'){doPaint(paintSel);toast(`${paintSel.name} lackiert.`)}
 else if(t.id=='unpaint'){doPaint(paintSel,true)}
 else if(t.id=='paintAll'){for(const q of [FRAMEP,...P.map(d=>parts[d.id])]){q.paint[paintUI.area]={col:paintUI.col,fin:paintUI.fin};applyPaint(q)}save();toast('Alles lackiert.')}
 else if(t.id=='unpaintAll'){for(const q of [FRAMEP,...P.map(d=>parts[d.id])]){q.paint={main:null,accent:null};applyPaint(q)}save();toast('Original-Lack ist zurück.')}
 else if(t.id=='stlink')openST();else if(t.id=='openVesc')openVesc();else if(t.id=='openChina')openChina()});
document.addEventListener('input',e=>{if(e.target.id=='cc')paintUI.col=e.target.value});
$('reset').onclick=()=>{if(busy)return;resetAll(true);toast('Alles zurück auf Stock.')};
function setMode(){const pm=mode=='paint';controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};$('tip').style.display='none'}

// ================= Feintuning =================
const TF=[['Reifen',[['pf','Luftdruck vorne','r',1.5,3.5,.1,' bar','Weniger Druck = mehr Grip, aber mehr Rollwiderstand.'],['pr','Luftdruck hinten','r',1.5,3.5,.1,' bar','']]],
 ['Fahrwerk',[['sf','Federung vorne','s',[['weich','Weich'],['mittel','Mittel'],['hart','Hart']],'Hart steckt härtere Landungen weg.'],['sr','Federung hinten','s',[['weich','Weich'],['mittel','Mittel'],['hart','Hart']],'']]],
 ['Antrieb',[['drive','Antrieb','s',[['rear','Nur hinten'],['front','Nur vorne'],['dual','Dual (Allrad)']],'Vorne/Dual braucht einen Frontmotor und einen China- oder VESC-Controller.'],['steer','Lenkung (Tastatur)','s',[['sanft','Sanft – baut sich langsam auf'],['normal','Normal'],['direkt','Direkt']],'Je länger du A/D hältst, desto stärker lenkst du.'],['fx','Geschwindigkeits-Effekt','s',[['an','An – Blur, Fisheye, Wackeln'],['aus','Aus']],'Bewegungsunschärfe am Rand + leichtes Fisheye bei Tempo.'],['launch','Anfahrstärke','s',[['sanft','Sanft'],['normal','Normal'],['hart','Hart']],''],['regen','Rekuperation (Motorbremse)','s',[['aus','Aus'],['schwach','Schwach'],['mittel','Mittel'],['stark','Stark']],''],['cruise','Tempomat (Taste T)','s',[['aus','Aus'],['an','An']],'']]],
 ['Licht',[['head','Scheinwerfer','s',[['auto','Automatisch'],['an','Immer an'],['aus','Aus']],''],['led.col','LED-Farbe','c'],['led.mode','LED-Effekt','s',[['static','Dauerlicht'],['breathe','Atmen'],['rainbow','Regenbogen'],['strobe','Stroboskop'],['police','Blau/Rot']],'Braucht eingebaute LEDs (Licht → LED-Beleuchtung).'],['led.bright','LED-Helligkeit','r',0,1,.05,'','']]],
 ['Fahrgefühl',[['brk','Bremskraft','s',[['normal','Normal (realistisch)'],['stark','Stark'],['extrem','Extrem']],'Bessere Bremsen in der Werkstatt bremsen zusätzlich stärker.'],['ws','Wheelspin vorne','s',[['aus','Aus'],['leicht','Leicht'],['normal','Normal'],['stark','Stark']],'Bei starken Rollern dreht das Vorderrad beim harten Anfahren durch.'],['smoke','Reifenqualm','s',[['an','An'],['aus','Aus']],''],['wear','Verschleiß (Reifen, Bremsen)','s',[['aus','Aus'],['normal','Normal'],['schnell','Schnell']],'Reifen nutzen sich mit Kilometern, Wheelspin und Rutschen ab, Bremsen beim Bremsen. Neues Teil einbauen = wieder 0 %.'],['sfeel','Geschwindigkeitsgefühl','s',[['normal','Normal'],['stark','Stark'],['extrem','Extrem']],'Sichtfeld, Kamera und Fahrtwind werden mit dem Tempo stärker.'],['shake','Kamera-Wackeln bei Tempo','s',[['aus','Aus'],['leicht','Leicht'],['normal','Normal']],'']]],
 ['Leute & Verkehr',[['ins','Beleidigungen','s',[['aus','Aus – keiner schimpft'],['harmlos','Harmlos – nur Sprüche'],['derb','Derb – Schimpfwörter'],['bodenlos','Bodenlos – richtig unter der Gürtellinie']],'Gilt für Pöbel-Raser, Autofahrer und alle anderen.'],['haters','Pöbel-Raser','s',[['an','An'],['aus','Aus']],'Wirkt beim nächsten Fahren.'],['honk','Autofahrer hupen & schimpfen','s',[['an','An'],['aus','Aus']],''],['races','Rennen-Einladungen','s',[['an','An'],['aus','Aus']],'Raser fordern dich zum Autobahnrennen heraus.'],['traffic','Verkehr','s',[['wenig','Wenig'],['normal','Normal'],['viel','Viel']],'Wirkt beim nächsten Fahren.'],['forest','Wald','s',[['licht','Licht'],['normal','Normal'],['dicht','Dicht']],'Dichter = mehr Bäume, braucht mehr Leistung. Wirkt beim nächsten Fahren.'],['vvol','Lautstärke Stimmen','r',0,1,.05,'','']]],
 ['Anzeige',[['unit','Tempo-Einheit','s',[['kmh','km/h'],['mph','mph']],'']]],
 ['Stimmen',[['voice','Stimmen','s',[['eleven','Echt (ElevenLabs)'],['system','Windows-Stimme']],'Echte KI-Stimmen laufen nur in der Desktop-App und brauchen deinen ElevenLabs-API-Key. Jeder neue Spruch kostet ein paar Credits, schon gehörte Sprüche sind gratis (gespeichert).'],['elkey','ElevenLabs API-Key','k']]]];
const tget=k=>k.split('.').reduce((o,x)=>o[x],CFG.tune),tset=(k,v)=>{const a=k.split('.');let o=CFG.tune;for(let i=0;i<a.length-1;i++)o=o[a[i]];o[a[a.length-1]]=v};
function openTune(){const el=$('vesc');el.style.display='grid';
 el.innerHTML=`<div class="box"><header><b>Feintuning</b><small>Reifen, Fahrwerk, Antrieb, Licht, Anzeige</small><span class="sp" style="flex:1"></span><button class="btn" id="vx">Schließen</button></header><div class="body">${TF.map(([sec,fs])=>`<div><h3 style="font:500 15px Outfit,sans-serif;margin:10px 0 2px;color:var(--acc)">${sec}</h3>${fs.map(([k,l,t,...o])=>{const v=t=='k'?'':tget(k);
  if(t=='r')return `<div class="vf"><label for="t_${k}">${l}</label><b id="tv_${k}" style="text-align:right">${(+v).toFixed(o[2]<1?(o[2]<.1?2:1):0)}${o[3]}</b><input id="t_${k}" type="range" data-tk="${k}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${v}" aria-label="${l}"><small>${o[4]||''}</small></div>`;
  if(t=='k'){let v2='';try{v2=localStorage.getItem('s5elkey')||''}catch(e){}return `<div class="vf"><label for="t_${k}">${l}</label><input id="t_${k}" type="password" data-tk="${k}" value="${esc(v2)}" placeholder="sk_…" autocomplete="off" style="grid-column:1/-1;width:100%;background:#0d0f12;border:1px solid #2b2f36;border-radius:6px;padding:7px 8px;font-size:15px"><small>elevenlabs.io → Profil → API Keys. Bleibt nur auf deinem PC gespeichert.</small></div>`}
  if(t=='c')return `<div class="vf"><label for="t_${k}">${l}</label><input id="t_${k}" type="color" data-tk="${k}" value="${v}" style="width:92px;height:34px"></div>`;
  return `<div class="vf"><label for="t_${k}">${l}</label><select id="t_${k}" data-tk="${k}">${o[0].map(([a,b])=>`<option value="${a}" ${v==a?'selected':''}>${b}</option>`).join('')}</select><small>${o[1]||''}</small></div>`}).join('')}</div>`).join('')}</div>
 <footer><button class="btn" id="tdef">Standardwerte</button><button class="btn on" id="vx2">Fertig</button></footer></div>`}
$('tune').onclick=()=>{if(!busy)openTune()};
const ledC=new THREE.Color();
function updateLED(T){const p=parts.led,L=CFG.tune.led,on=elecOn()&&p.present&&p.variant>0;let k=+L.bright;ledC.set(L.col);
 if(L.mode=='breathe')k*=.2+.8*(.5+.5*Math.sin(T*2.2));else if(L.mode=='rainbow')ledC.setHSL((T*.12)%1,1,.5);else if(L.mode=='strobe')k*=(T*7%1)<.3?1:0;else if(L.mode=='police')ledC.set(Math.floor(T*4)%2?'#1144ff':'#ff1122');
 M.led.emissive.copy(ledC);M.led.emissiveIntensity=on?k*7:0;for(const l of p.lights||[]){l.color.copy(ledC);l.intensity=on?k*2.5:0}}
// ================= VESC Tool =================
const VF=[
 ['Motor',[['motorMax','Motor Current Max','A',5,200,1,'Phasenstrom = Drehmoment. Zu hoch → Motor überhitzt.'],['motorBrake','Motor Current Max Brake','A',-200,0,1,'Bremsstrom (negativ).'],['absMax','Absolute Maximum Current','A',20,300,1,'Abschaltgrenze bei Stromspitzen.'],['erpm','Max ERPM','',2000,100000,500,'Elektrische Drehzahl → Tempolimit.'],['polePairs','Motor Pole Pairs','',4,30,1,'Nabenmotoren 10": meist 15.'],['tempMotor','Motor Temp Cutoff Start','°C',60,150,1,'Ab hier wird gedrosselt.'],['wheel','Wheel Diameter','mm',200,300,1,'']]],
 ['Akku',[['battMax','Battery Current Max','A',2,200,1,'Strom aus dem Akku = Leistung. Mehr als der Akku kann → Akku heizt.'],['battRegen','Battery Current Max Regen','A',-60,0,1,'Rekuperation beim Bremsen.'],['cutStart','Battery Voltage Cutoff Start','V',30,70,.5,''],['cutEnd','Battery Voltage Cutoff End','V',30,70,.5,'']]],
 ['FOC',[['mode','Motor Type','',0,0,0,'FOC = Sinus (leise, effizient). BLDC = Rechteck (laut, roh).',['foc','bldc']],['fw','Field Weakening Current Max','A',0,60,1,'Feldschwächung: mehr Topspeed, viel mehr Hitze.'],['dutyMax','Max Duty Cycle','%',50,99,1,''],['tempCtrl','MOSFET Temp Cutoff Start','°C',60,110,1,'']]],
 ['App',[['curve','Throttle Curve','',0,0,0,'Wie das Gas anspricht.',['linear','expo','natural']]]]];
let vTab=0;
function openVesc(){const C=CT[parts.controller.variant],c=CFG.vesc,sp=spec();const el=$('vesc');el.style.display='grid';
 el.innerHTML=`<div class="box"><header><b>VESC Tool</b><small>${C.n} · FW 6.05 · ${sp.V} V verbunden</small><span class="sp" style="flex:1"></span><button class="btn" id="vx">Schließen</button></header>
 <div class="tabs">${VF.map((t,i)=>`<button class="btn ${i==vTab?'on':''}" data-vt="${i}">${t[0]}</button>`).join('')}<button class="btn ${vTab==9?'on':''}" data-vt="9">Echtzeit</button></div>
 <div class="body">${vTab==9?realtime():VF[vTab][1].map(([k,l,u,mi,ma,st,hint,opts])=>`<div class="vf"><label for="v_${k}">${l}${u?' ('+u+')':''}</label>${opts?`<select id="v_${k}" data-vk="${k}">${opts.map(o=>`<option ${c[k]==o?'selected':''}>${o}</option>`).join('')}</select>`:`<input type="number" id="v_${k}" data-vk="${k}" value="${c[k]}" min="${mi}" max="${ma}" step="${st}">`}${opts?'':`<input type="range" data-vk="${k}" value="${c[k]}" min="${mi}" max="${ma}" step="${st}" aria-label="${l}">`}<small>${hint}</small></div>`).join('')}</div>
 <div style="padding:0 14px 8px" id="vmsg">${vmsg()}</div>
 <footer><button class="btn" id="vdef">Standardwerte</button><button class="btn" id="vdet">Motor erkennen (FOC Detect)</button><button class="btn on" id="vwrite">Write Motor & App Config</button></footer></div>`}
function realtime(){const sp=spec(),T=APP.temps||{m:25,c:25};return `<div class="vf"><label>Spannung</label><b>${sp.V.toFixed(1)} V</b></div><div class="vf"><label>Max. Leistung</label><b>${sp.pw} W</b></div><div class="vf"><label>Topspeed (berechnet)</label><b>${Math.round(sp.vmax*3.6)} km/h</b></div><div class="vf"><label>Temp. Motor / MOSFET</label><b>${T.m.toFixed(0)} / ${T.c.toFixed(0)} °C</b></div>`}
function vmsg(){const C=CT[parts.controller.variant],c=CFG.vesc,B=BAT[parts.battery.variant],Mo=MOT[parts.motor.variant],w=[];
 if(c.motorMax>C.hwPh)w.push(`<span class="vbad">Motorstrom ${c.motorMax} A über Hardware-Limit (${C.hwPh} A) – der Controller kann abrauchen.</span>`);
 if(c.battMax>C.hwBatt)w.push(`<span class="vbad">Akkustrom über Hardware-Limit (${C.hwBatt} A).</span>`);
 if(c.battMax>B.maxA)w.push(`<span class="vwarn">Akku ${B.n} schafft dauerhaft nur ${B.maxA} A.</span>`);
 if(c.motorMax>Mo.cont*1.6)w.push(`<span class="vwarn">${Mo.n} hält dauerhaft ca. ${Mo.cont} A – bei ${c.motorMax} A wird er schnell heiß.</span>`);
 if(B.v>C.maxV)w.push(`<span class="vbad">Akku-Spannung zu hoch für diesen Controller!</span>`);
 return w.join('<br>')||'<span style="color:var(--ok)">Alles im grünen Bereich.</span>'}
function openChina(){const C=CT[parts.controller.variant],stock=!!C.cap,c=stock?CFG.stock:CFG.china,el=$('vesc');el.style.display='grid';
 el.innerHTML=`<div class="box" style="width:min(460px,94vw)"><header><b>${C.n}</b><span class="sp" style="flex:1"></span><button class="btn" id="vx">Schließen</button></header><div class="body" style="grid-template-columns:1fr">
 <div class="vf"><label>Ansteuerung (Wellenform)</label><select data-ck="wave"><option value="sine" ${c.wave=='sine'?'selected':''}>Sinus (leise)</option><option value="square" ${c.wave=='square'?'selected':''}>Rechteck (laut, mehr Punch)</option></select><small>Hört man beim Fahren deutlich: Sinus summt sauber, Rechteck surrt und brummt.</small></div>
 <div class="vf"><label>Tempolimit (P-Setting)</label><select data-ck="limit">${(stock?[20,25]:[20,25,35,45,99]).map(v=>`<option value="${v}" ${c.limit==v?'selected':''}>${v==99?'offen':v+' km/h'}</option>`).join('')}</select><small>${stock?'Stock-Firmware: 20 km/h für die Straße (ABE), 25 nur Privatgelände.':'Über 20 km/h nur auf Privatgelände.'}</small></div></div>
 <footer><button class="btn on" id="vx2">Speichern</button></footer></div>`}
$('vesc').addEventListener('input',e=>{if(e.target.id=='gname')return;const tk=e.target.dataset.tk;if(tk=='elkey'){try{localStorage.setItem('s5elkey',e.target.value.trim())}catch(x){}return}if(tk){const v=e.target.type=='range'?+e.target.value:e.target.value;tset(tk,v);const f=TF.flatMap(x=>x[1]).find(q=>q[0]==tk),lab=document.getElementById('tv_'+tk);if(lab&&f)lab.textContent=(+v).toFixed(f[5]<1?(f[5]<.1?2:1):0)+f[6];stats();save();if(APP.mode=='shop')drawScreen();return}const k=e.target.dataset.vk;if(k){const v=e.target.tagName=='SELECT'?e.target.value:+e.target.value;CFG.vesc[k]=v;$('vesc').querySelectorAll(`[data-vk="${k}"]`).forEach(x=>{if(x!==e.target)x.value=v});$('vmsg').innerHTML=vmsg()}
 const ck=e.target.dataset.ck;if(ck){const C=CT[parts.controller.variant],c=C.cap?CFG.stock:CFG.china;c[ck]=ck=='limit'?+e.target.value:e.target.value}stats();save()});
const esc0=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function gList(){try{return JSON.parse(localStorage.getItem('s5garage')||'[]')}catch(e){return []}}
function gPut(l){try{localStorage.setItem('s5garage',JSON.stringify(l));return true}catch(e){toast('Speichern nicht möglich – Speicher voll oder gesperrt.',1);return false}}
function gSum(){const s=spec();return `${CT[parts.controller.variant].n} · ${MOT[parts.motor.variant].n} · ${s.V} V · ${Math.round(s.vmax*3.6)} km/h`}
function openGarage(){const l=gList(),el=$('vesc');el.style.display='grid';
 el.innerHTML=`<div class="box" style="width:min(580px,94vw)"><header><b>Meine Roller</b><small>${l.length} gespeichert</small><span class="sp" style="flex:1"></span><button class="btn" id="vx">Schließen</button></header><div style="padding:12px 14px">
 <label class="l" for="gname">Aktuellen Roller speichern als</label><div class="row"><input id="gname" maxlength="40" placeholder="z. B. S5 Street-Tuning" style="flex:2;min-width:160px;background:#0d0f12;border:1px solid #2b2f36;border-radius:8px;padding:8px 10px;font-size:16px"><button class="btn on" id="gsave">Speichern</button></div>
 ${l.length?'<div class="cards">'+l.map((g,i)=>`<div class="card"><h3>${esc(g.name)}</h3><p>${esc(g.sum)}<br>${esc(new Date(g.t).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}))}</p><div class="row"><button class="btn on" data-gload="${i}">Laden</button><button class="btn" data-gover="${i}">Überschreiben</button><button class="btn" data-gdel="${i}">Löschen</button></div></div>`).join('')+'</div>':'<p style="color:var(--mute);margin:12px 2px">Noch keine Roller gespeichert. Gib oben einen Namen ein und speichere deinen aktuellen Aufbau.</p>'}</div></div>`}
$('garage').onclick=()=>{if(!busy)openGarage()};
$('vesc').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id=='gsave'){const n=$('gname').value.trim()||('Roller '+(gList().length+1));const l=gList();l.unshift({name:n,t:Date.now(),sum:gSum(),data:snap()});if(gPut(l)){toast(`„${n}“ gespeichert.`);openGarage()}return}
 if(t.dataset.gload){const g=gList()[+t.dataset.gload];if(!g)return;resetAll(false,g.data);save();$('vesc').style.display='none';toast(`„${g.name}“ geladen.`);return}
 if(t.dataset.gover){const l=gList(),i=+t.dataset.gover;if(!t.dataset.sure){t.dataset.sure=1;t.textContent='Sicher?';return}l[i]=Object.assign(l[i],{t:Date.now(),sum:gSum(),data:snap()});if(gPut(l)){toast(`„${l[i].name}“ überschrieben.`);openGarage()}return}
 if(t.dataset.gdel){const l=gList(),i=+t.dataset.gdel;if(!t.dataset.sure){t.dataset.sure=1;t.textContent='Wirklich löschen?';return}const n=l[i].name;l.splice(i,1);if(gPut(l)){toast(`„${n}“ gelöscht.`);openGarage()}return}
 if(t.id=='tdef'){Object.assign(CFG.tune,JSON.parse(JSON.stringify(TDEF)));openTune();save();stats();return}
 if(t.id=='vx'||t.id=='vx2'){$('vesc').style.display='none';stats();ui()}
 else if(t.dataset.vt){vTab=+t.dataset.vt;openVesc()}else if(t.id=='vdef'){Object.assign(CFG.vesc,VDEF);openVesc();save()}
 else if(t.id=='vdet'){toast('FOC Detection … Motor gemessen: R 0,092 Ω · L 210 µH · λ 0,0135 Wb – übernommen.');clicks(30,1.5,1200,.15)}
 else if(t.id=='vwrite'){toast('Konfiguration geschrieben ✓');save();stats()}});

// ================= Zeiger =================
const ray=new THREE.Raycaster(),ptr=new THREE.Vector2(),scr={x:0,y:0};let downAt=null,hover=null;const cvs=renderer.domElement;
function rootMeshes(){const a=[];ROOT.traverseVisible(o=>{if((o.isMesh||o.isInstancedMesh)&&!o.userData.noHit)a.push(o)});return a}
function setPtr(e){const r=cvs.getBoundingClientRect();ptr.x=(e.clientX-r.left)/r.width*2-1;ptr.y=-(e.clientY-r.top)/r.height*2+1;scr.x=e.clientX;scr.y=e.clientY}
function pick(){ray.setFromCamera(ptr,camera);const mh=ray.intersectObjects(rootMeshes(),false)[0];
 if(mode=='screw'){const prox=[];for(const d of P){const p=parts[d.id];if(p.present)for(const F of p.fasteners)prox.push(F.proxy)}const ph=ray.intersectObjects(prox,false)[0];if(ph&&(!mh||ph.distance<=mh.distance+.03))return {fast:ph.object.userData.fast}}
 if(mh){let o=mh.object;while(o&&!o.userData.partId&&o!==ROOT)o=o.parent;return {part:o&&o.userData.partId?parts[o.userData.partId]:null,frame:true}}return null}
cvs.addEventListener('pointerdown',e=>{if(APP.mode!='shop')return;setPtr(e);downAt={x:e.clientX,y:e.clientY};audio()});
addEventListener('pointerup',e=>{gas=false;if(APP.mode!='shop')return;if(downAt&&e.target===cvs&&Math.hypot(e.clientX-downAt.x,e.clientY-downAt.y)<6){setPtr(e);const h=pick();
  if(mode=='paint'){if(h){paintSel=h.part||FRAMEP;ui()}}
  else if(h&&h.fast)fastClick(h.fast);else if(h&&h.part){if(h.part.present&&h.part.fasteners.every(F=>F.state=='out')&&sel===h.part)removePart(h.part);else select(h.part)}else if(h&&h.frame){select(null,false)}}downAt=null});
cvs.addEventListener('pointermove',e=>setPtr(e));cvs.addEventListener('pointerleave',()=>$('tip').style.display='none');cvs.addEventListener('contextmenu',e=>e.preventDefault());
function hoverStep(){const tip=$('tip'),h=pick();hover=h&&h.fast?h.fast:null;let t='';
 if(hover)t=`${parts[hover.part].name}: ${KIND[hover.k].n} – ${hover.state=='in'?(hover.k=='plug'?'abziehen':'lösen'):(hover.k=='plug'?'einstecken':'festziehen')}`;
 else if(h&&h.part)t=`${h.part.name} · ${h.part.variants[h.part.variant].n}`+(mode=='paint'?' – klicken zum Auswählen':'');else if(h&&h.frame&&mode=='paint')t='Rahmen & Trittbrett';
 cvs.style.cursor=t?'pointer':'grab';if(t&&matchMedia('(hover:hover)').matches){tip.textContent=t;tip.style.display='block';tip.style.left=scr.x+14+'px';tip.style.top=scr.y+14+'px'}else tip.style.display='none'}
addEventListener('keydown',e=>{if(APP.mode=='shop'&&e.code=='Space'&&power){gas=true;e.preventDefault()}});addEventListener('keyup',e=>{if(e.code=='Space')gas=false});

// ================= Reset / Laden =================
function applyModelLook(){const Mo=MODELS[curModel];for(const k of ['frame','frameDS'])M[k].color.set(Mo.main);M.orange.color.set(Mo.acc);
 if(M.decal.map)M.decal.map.dispose();M.decal.map=label(Mo.decal[0],Mo.decal[1]);M.decal.needsUpdate=true;ROOT.scale.set(...Mo.sc);$('top').querySelector('h1').innerHTML=`${esc(Mo.n.split(' ')[0])} <b>${esc(Mo.n.split(' ').slice(1).join(' ')||'')}</b> · Werkstatt`}
function resetAll(stock,given){power&&setPower(false);if(flipped){ROOT.rotation.x=0;ROOT.position.y=0;flipped=false;$('flip').classList.remove('on');$('flip').textContent='Umdrehen'}
 const sv=stock?null:given?(useCfg(given),given):loadSaved();if(stock){Object.assign(CFG.vesc,VDEF);Object.assign(CFG.china,{wave:'square',limit:25,start:'normal'});Object.assign(CFG.stock,{wave:'sine',limit:20});Object.assign(CFG.tune,JSON.parse(JSON.stringify(TDEF)))}
 const sm=sv?Object.fromEntries(sv.parts.map(x=>[x.id,x])):{};
 if(sv&&sv.model){const mi=MODELS.findIndex(x=>x.id==sv.model);if(mi>=0)curModel=mi}applyModelLook();const st0=MODELS[curModel].st;
 for(const d of P){const p=parts[d.id],s=sm[d.id];const sv0=d.id=='rwheel'||d.id=='fwheel'?(st0.tires||0):(st0[d.id]||0);p.variant=s&&p.variants[s.v]?s.v:(p.variants[sv0]?sv0:0);p.lastVariant=p.variant;p.paint=s&&s.paint?s.paint:{main:null,accent:null};p.broken=!!(s&&s.b);p.wear=s&&s.w||0;p.autoBack=false}
 FRAMEP.paint=sv&&sv.frame?sv.frame:{main:null,accent:null};
 for(const d of P){const p=parts[d.id];p.present=true;buildPart(p)}for(const d of P)setFasteners(parts[d.id],true);
 for(const d of P){const p=parts[d.id],s=sm[d.id];if(s&&s.pr===false){p.present=false;p.group.visible=false;for(const F of p.fasteners){F.state='out';freeSlot(F);trayPut(F,true)}}}
 applyPaint(FRAMEP);sel=null;paintSel=null;ui();if(stock)save()}

// ================= App / Modus =================
const APP=window.APP={THREE,renderer,render,composer,parts,P,ROOT,FRAME,spec,motorSynth,audio,clicks,toast,cfg:CFG,M,mesh,tube,rbox,cv,tex,normalFrom,grain,noise,blobs,label,save,status,
 mode:'shop',batt:1,bricked:()=>bricked(),modelId:()=>MODELS[curModel].id,modelName:()=>MODELS[curModel].n,modelTag:()=>MODELS[curModel].decal[1],refreshStats:()=>{stats()},addDamage:a=>addDamage(a),applyDamage:()=>applyDamage(),breakPart:id=>breakPart(id),dropPart:id=>dropPart(parts[id]),looseOf:id=>looseOf(parts[id]),openTune:()=>openTune(),openCtrl:()=>{const C=CT[parts.controller.variant];if(!parts.controller.present){toast('Kein Controller eingebaut.',1);return}C.type=='vesc'?openVesc():openChina()},elKey:()=>{try{return localStorage.getItem('s5elkey')||''}catch(e){return ''}},updateLED,setPower:v=>setPower(v),isOn:()=>power,temps:{m:25,c:25},H:()=>H_(),HW:()=>hw(),drawScreen,setSpeed:v=>{speed=v},elecOn,ctrlOn,pmrem,QUAL:()=>QUAL[qi],applyQuality,grade};
let ride=null;
$('ride').onclick=async()=>{if(busy)return;if(flipped){ROOT.rotation.x=0;ROOT.position.y=0;flipped=false;$('flip').classList.remove('on');$('flip').textContent='Umdrehen'}
 $('load').style.display='grid';$('load').style.opacity=1;$('load').firstElementChild.firstChild.textContent='Map wird geladen …';$('lp').textContent='Lade Fahrmodus';
 try{if(!ride){const R=await import('./ride.js');ride=await R.createRide(APP,t=>$('lp').textContent=t);APP.rideBuilt=1}
  APP.mode='ride';for(const d of P){for(const F of parts[d.id].fasteners){F.ring.visible=false}}
  ride.enter();document.querySelectorAll('#top,#left,#side,#stats').forEach(e=>e.style.display='none');$('hud').style.display='block';
 }catch(e){console.error(e);toast('Fahrmodus konnte nicht laden: '+e.message,1)}
 setTimeout(()=>{$('load').style.opacity=0;setTimeout(()=>$('load').style.display='none',600)},200)};
APP.backToShop=()=>{APP.mode='shop';scene.add(ROOT);ROOT.position.set(0,0,0);ROOT.rotation.set(0,0,0);ROOT.updateMatrixWorld(true);speed=0;
 document.querySelectorAll('#top,#left,#side,#stats').forEach(e=>e.style.display='');$('hud').style.display='none';ui();updateEnv()};

// ================= ST-Link (Kabel-Flash direkt am Controller) =================
let stG=null,stLog=[],stBusy=false,stConn=false;
function stVisual(on){if(on&&!stG){stG=new THREE.Group();const L=CT[parts.controller.variant].L,x=.205-L/2-.03;
  mesh(rbox(.055,.012,.022,.003),STD({color:0x1f5fd6,roughness:.4}),stG,{p:[x-.09,.135,.05]});
  [0xff2020,0x111111,0xffd000,0x20c040].forEach((c,i)=>cable([[x+.01,.168,-.01+i*.007],[x-.03,.14,.02+i*.005],[x-.07,.135,.045+i*.003]],.0012,stG).material=STD({color:c,roughness:.5}));
  ROOT.add(stG)}if(!on&&stG){ROOT.remove(stG);stG=null}}
function openST(){const ok=parts.controller.present&&!parts.bodenwanne.present&&flipped;const el=$('vesc');el.style.display='grid';
 el.innerHTML=`<div class="box" style="width:min(620px,94vw)"><header><b>ST-Link Flasher</b><small>${esc(MODELS[curModel].n)} · ${esc(CT[parts.controller.variant].n)}</small><span class="sp" style="flex:1"></span><button class="btn" id="stx">Schließen</button></header>
 <div style="padding:12px 14px">${ok?'':`<p class="vwarn">Erst ran an den Controller: Roller <b>umdrehen</b> und die <b>Bodenwanne</b> abschrauben. Dann die vier Kabel (3,3 V · SWDIO · SWCLK · GND) an die Debug-Pads.</p>`}
 <div id="stlog" style="height:190px;overflow:auto;background:#07080a;border:1px solid #2b2f36;border-radius:8px;padding:8px 10px;font:12px 'JetBrains Mono',monospace;color:#9fe3dc;white-space:pre-wrap">${esc(stLog.join('\n'))||'Bereit.'}</div>
 <div class="row" style="margin-top:10px"><button class="btn ${stConn?'':'on'}" id="stc" ${ok&&!stBusy&&!stConn?'':'disabled'}>Verbinden</button><button class="btn" id="stu" ${stConn&&!stBusy?'':'disabled'}>Original-Firmware / Unbrick</button></div>
 <label class="l">CFW-Datei per Kabel flashen (Freischalten nicht nötig)</label><div class="row"><select id="stf" style="flex:2;background:#0d0f12;border:1px solid #2b2f36;border-radius:8px;padding:7px;color:inherit">${(CFG.cfw.files||[]).filter(f=>f.model===MODELS[curModel].id).map((f,i)=>`<option value="${CFG.cfw.files.indexOf(f)}">${esc(f.name)}</option>`).join('')||'<option value="">Keine Datei – im Handy mit dem Datei Generator erstellen</option>'}</select><button class="btn" id="stw" ${stConn&&!stBusy?'':'disabled'}>Flashen</button></div>
 <p style="color:var(--mute);font-size:12px">Der ST-Link geht immer – auch wenn Bluetooth-Flash abgebrochen ist und der Controller gebrickt ist.</p></div></div>`;const lg=$('stlog');if(lg)lg.scrollTop=1e6}
function stRun(lines,ms,done){stBusy=true;let i=0;const go=()=>{stLog.push(lines[i]);i++;if($('vesc').style.display!='none'&&$('stlog'))openST();if(i<lines.length)setTimeout(go,ms*(.5+Math.random()));else{stBusy=false;done&&done();openST()}};go()}
$('vesc').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id=='stx'){$('vesc').style.display='none';stVisual(false);stConn=false;ui();return}
 if(t.id=='stc'){stVisual(true);stLog=[];clicks(2,.2,1500,.2);stRun(['[ReFlasher] Suche ST-Link …','Info : STLINK V2J37S7 (API v2) VID:PID 0483:3748','[ReFlasher] Found ST-Link','Info : clock speed 1000 kHz','Info : Target voltage: 3.23','Info : stm32f1x.cpu: hardware has 6 breakpoints, 4 watchpoints','[ReFlasher] Connected to target ✓'+(bricked()?'  (Firmware beschädigt – Unbrick empfohlen)':'')],350,()=>{stConn=true});return}
 if(t.id=='stu'){const L=['Lösche Flash (mass erase) …','Schreibe Bootloader …'];for(let b=16;b<=128;b+=16)L.push('Schreibe '+b+' KB / 128 KB …');L.push('Verify … OK','Reset target …','✓ Original-Firmware installiert, Controller lebt wieder!');
  stRun(L,260,()=>{CFG.cfw.bricked=CFG.cfw.bricked||{};delete CFG.cfw.bricked[MODELS[curModel].id];CFG.cfw.flashed=null;save();stats();toast('Controller per ST-Link gerettet ✓')});return}
 if(t.id=='stw'){const fi=$('stf').value;if(fi===''){toast('Erst im Handy eine Datei erstellen.',1);return}const f=CFG.cfw.files[+fi];const L=['Lade '+f.name+' …','Lösche Flash …'];for(let b=16;b<=128;b+=16)L.push('Schreibe '+b+' KB / 128 KB …');L.push('Verify … OK','Reset target …','✓ CFW aktiv: '+f.top+' km/h · '+f.kw+' kW');
  stRun(L,260,()=>{CFG.cfw.bricked=CFG.cfw.bricked||{};delete CFG.cfw.bricked[MODELS[curModel].id];CFG.cfw.unlocked[MODELS[curModel].id]=true;CFG.cfw.flashed=Object.assign({},f);save();stats();toast('CFW per ST-Link geflasht ✓')});return}},true);

// ================= Startmenü / Rollerwahl =================
function openMenu(first){const el=$('menu');el.style.display='grid';const cur=MODELS[curModel];
 el.innerHTML=`<div class="mbox"><h1>S5 <b>Werkstatt</b></h1><p class="ms">Roller aussuchen, umbauen, lackieren und fahren.</p>
 ${first?`<div class="row" style="justify-content:center;margin:14px 0 4px"><button class="btn on" id="mgo" style="font-size:17px;padding:10px 26px">Weiter mit: ${esc(cur.n)}</button></div><p class="ms">…oder einen anderen Roller wählen (jeder merkt sich seinen Aufbau):</p>`:`<p class="ms">Roller wählen – jeder Roller merkt sich seinen eigenen Aufbau automatisch.</p>`}
 <div class="mg">${MODELS.map((x,i)=>`<button class="mc ${i==curModel?'cur':''}" data-model="${i}"><i style="background:linear-gradient(135deg,${x.main} 55%,${x.acc} 55%)"></i><b>${esc(x.n)}</b><span>${esc(x.tag)}${modelSave(x.id)?' · 💾 dein Aufbau':''}</span><small>${esc(x.spec)}</small></button>`).join('')}</div>
 ${first?'':'<div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="mclose">Abbrechen</button></div>'}<p class="ms" style="font-size:11.5px;margin-top:10px">Technische Werte ca. Alle Modelle nutzen dasselbe Grundgerüst – unterschiedlich sind Größe, Farben, Stock-Teile und Leistung.</p></div>`}
$('menu').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;audio();
 if(t.id=='mgo'||t.id=='mclose'){$('menu').style.display='none';return}
 if(t.dataset.model){save();const i=+t.dataset.model,sv=modelSave(MODELS[i].id);curModel=i;if(sv)resetAll(false,sv);else resetAll(true);save();$('menu').style.display='none';toast(MODELS[curModel].n+(sv?' – dein gespeicherter Aufbau ist geladen.':' steht komplett Stock in der Werkstatt.'));$('home').click()}});
$('pick').onclick=()=>{if(!busy)openMenu(false)};

// ================= Umgebungs-Reflexionen =================
let envRT=null;const cubeRT=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType});const cubeCam=new THREE.CubeCamera(.05,30,cubeRT);cubeCam.position.set(0,.7,0);scene.add(cubeCam);
function updateEnv(){ROOT.visible=false;GAR.dust.visible=false;renderer.toneMapping=THREE.NoToneMapping;cubeCam.update(renderer,scene);renderer.toneMapping=THREE.AgXToneMapping;ROOT.visible=true;GAR.dust.visible=true;
 const r=pmrem.fromCubemap(cubeRT.texture);if(envRT)envRT.dispose();envRT=r;scene.environment=r.texture;scene.environmentIntensity=.9}

// ================= Start =================
garage();buildFrame();resetAll(false);setMode();applyQuality();
openMenu(true);{const up=new URLSearchParams(location.search).get('updated');if(up)setTimeout(()=>toast('Update installiert: Version '+up+' ✓'),1800)}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);if(APP.onResize)APP.onResize()});
const clock=new THREE.Clock();let frame=0,fpsT=0,fpsN=0;const fpsEl=document.createElement('div');fpsEl.style.cssText='position:fixed;left:50%;bottom:4px;transform:translateX(-50%);font:12px Inter;color:#9aa1ab;z-index:30;pointer-events:none;text-shadow:0 1px 4px #000';document.body.appendChild(fpsEl);
renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05),T=clock.elapsedTime;frame++;grade.uniforms.uTime.value=T;fpsN++;fpsT+=dt;if(fpsT>=1){fpsEl.textContent=fpsN+' FPS · Grafik: '+QUAL[qi].n+(VER?' · v'+VER:'');fpsN=0;fpsT=0}
 for(let i=tweens.length-1;i>=0;i--){const w=tweens[i];w.t+=dt;const k=Math.min(1,w.t/w.dur);w.fn(ease(k));if(k>=1){tweens.splice(i,1);w.done&&w.done()}}
 if(APP.mode=='ride'&&ride){ride.update(dt,T);render(ride.scene,ride.camera);return}
 controls.update();
 const pulse=1+Math.sin(T*6)*.18;
 for(const d of P){const p=parts[d.id];for(const F of p.fasteners){const show=mode=='screw'&&p.present&&(sel===p||hover===F)&&!F.busy;F.ring.visible=show;if(show){F.ring.material=F.state=='in'?ringMat:ringMatO;F.ring.scale.setScalar(hover===F?1.5:pulse)}}}
 if(frame%2==0)hoverStep();
 GAR.dust.rotation.y+=dt*.01;GAR.dust.position.y=Math.sin(T*.2)*.05;
 const hl=parts.headlight.present&&elecOn()&&CFG.tune.head!='aus',tl=parts.taillight.present&&elecOn();
 M.emitW.emissiveIntensity=hl?6:0;headSpot.intensity=hl?18:0;M.emitR.emissiveIntensity=tl?(parts.taillight.variant==2?(Math.sin(T*8)>0?6:1.5):3):0;M.emitRGB.emissiveIntensity=elecOn()?3:0;M.emitRGB.emissive.setHSL((T*.15)%1,1,.5);
 const s=spec(),drive=ctrlOn()&&parts.motor.present&&!parts.motor.broken;speed+=((gas&&drive?s.vmax:0)-speed)*Math.min(1,dt*(gas?1.2:.8));if(speed<.05)speed=0;
 const sp=(parts.motor.spin&&parts.motor.present);if(sp){parts.motor.spin.rotation.z-=speed/.128*dt;if(parts.rwheel.spin)parts.rwheel.spin.rotation.z=parts.motor.spin.rotation.z}
 if(!APP.shopSynth&&gas)APP.shopSynth=motorSynth();if(APP.shopSynth)APP.shopSynth.set(speed/(2*Math.PI*.128)*60,gas?.4:0,s.wave,drive&&speed>.1);
 if(parts.fmotor.spin&&s.drive!='rear')parts.fmotor.spin.rotation.z-=speed/.128*dt;updateLED(T);
 if(power&&frame%4==0)drawScreen();
 render(scene,camera);
 if(frame==3)updateEnv();
 if(frame==2){window.__ok=1;const l=$('load');l.style.opacity=0;setTimeout(()=>l.style.display='none',700)}});
