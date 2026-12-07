import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';

export async function createRide(A,prog){
const tick=async t=>{prog(t);await new Promise(r=>setTimeout(r,0))};
const {cv,tex,normalFrom,noise,blobs}=A;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),D2R=Math.PI/180,clamp=THREE.MathUtils.clamp,lerp=THREE.MathUtils.lerp;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const wrapA=a=>{a=(a+Math.PI)%(Math.PI*2);if(a<0)a+=Math.PI*2;return a-Math.PI};
const TUv=(k,d)=>{const v=A.cfg.tune[k];return v===undefined?d:v};
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,2200);
A.onResize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};

// ================= Rauschen / Gelände =================
function hash(x,z){const h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)}
function vn(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),a=hash(xi,zi),b=hash(xi+1,zi),c=hash(xi,zi+1),d=hash(xi+1,zi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,z,o=5){let s=0,a=1,f=1,n=0;for(let i=0;i<o;i++){s+=a*vn(x*f,z*f);n+=a;a*=.5;f*=2}return s/n}
const K=1.7,HALF=Math.round(700*K),MS=1.75*K;
const baseH=(x,z)=>{const r=Math.hypot(x,z);return (fbm(x/170+3.1,z/170-1.7)-.5)*34+(fbm(x/38,z/38,3)-.5)*3+Math.pow(Math.max(0,r-(HALF-90)),1.5)*.06};
const forestM=(x,z)=>fbm(x/110+11,z/110+4,4);
const fieldM=(x,z)=>fbm(x/190+40,z/190-7,3),isField=(x,z)=>(fieldM(x,z)>.57&&forestM(x,z)<.47)||(Math.abs(z-262*K)<70*K&&Math.abs(z-262*K)>7&&Math.abs(x)<340*K&&Math.abs(x)>40);

await tick('Straßen werden vermessen');
// ================= Straße & Waldweg =================
const RP=[[-230,-140],[-120,-205],[0,-214],[120,-200],[230,-130],[272,0],[222,140],[110,212],[-20,226],[-150,190],[-250,90],[-276,-30]];
const rc=new THREE.CatmullRomCurve3(RP.map(([x,z])=>V(x*MS,0,z*MS)),true,'centripetal');
const NR=4000,road=[];
for(let i=0;i<NR;i++){const p=rc.getPointAt(i/NR),t=rc.getTangentAt(i/NR);road.push({x:p.x,z:p.z,tx:t.x,tz:t.z,half:4,kind:'road',i,y:baseH(p.x,p.z)})}
function smoothY(arr,win,pass,closed){for(let k=0;k<pass;k++){const y=arr.map(s=>s.y);for(let i=0;i<arr.length;i++){let s=0,n=0;for(let j=-win;j<=win;j++){let q=i+j;if(closed)q=(q+arr.length)%arr.length;else if(q<0||q>=arr.length)continue;s+=y[q];n++}arr[i].y=s/n}}}
smoothY(road,22,5,true);
for(const s of road){s.town=s.z<-300*K&&Math.abs(s.x)<270*K;s.vill=s.z>330*K&&Math.abs(s.x)<230*K;s.ind=s.x>360*K&&Math.abs(s.z)<190*K;s.area=s.town||s.vill||s.ind}
const nearRoad=(x,z)=>{let b=null,bd=1e9;for(const s of road){const d=(s.x-x)**2+(s.z-z)**2;if(d<bd){bd=d;b=s}}return b};
const PP=[[195,-150],[150,-95],[95,-62],[45,-10],[-5,30],[-55,70],[-95,120],[-128,165]];
for(const q of PP){q[0]*=MS;q[1]*=MS}
const pa=nearRoad(...PP[0]),pb=nearRoad(...PP[PP.length-1]);PP[0]=[pa.x,pa.z];PP[PP.length-1]=[pb.x,pb.z];
const pc=new THREE.CatmullRomCurve3(PP.map(([x,z])=>V(x,0,z)),false,'centripetal');
const NPth=1400,path=[];
for(let i=0;i<NPth;i++){const p=pc.getPointAt(i/(NPth-1)),t=pc.getTangentAt(i/(NPth-1));path.push({x:p.x,z:p.z,tx:t.x,tz:t.z,half:1.7,kind:'dirt',i,y:baseH(p.x,p.z)})}
smoothY(path,5,2,false);
for(let i=0;i<40;i++){const w=1-i/40;path[i].y=lerp(path[i].y,pa.y,w);path[NPth-1-i].y=lerp(path[NPth-1-i].y,pb.y,w)}
function slopes(arr,closed){for(let i=0;i<arr.length;i++){const a=arr[closed?(i-1+arr.length)%arr.length:Math.max(0,i-1)],b=arr[closed?(i+1)%arr.length:Math.min(arr.length-1,i+1)];const d=Math.hypot(b.x-a.x,b.z-a.z)||1;arr[i].dy=(b.y-a.y)/d}}
const HP=[[-437,157],[-475,290],[-430,420],[-300,500],[0,505],[300,500],[430,420],[475,290],[388,245]].map(([x,z])=>[x*K,z*K]);
{const a=nearRoad(...HP[0]),b=nearRoad(...HP[HP.length-1]);HP[0]=[a.x,a.z];HP[HP.length-1]=[b.x,b.z];var hwA=a,hwB=b}
const hc=new THREE.CatmullRomCurve3(HP.map(([x,z])=>V(x,0,z)),false,'centripetal'),NH=1800,hwy=[];
for(let i=0;i<NH;i++){const p=hc.getPointAt(i/(NH-1)),t=hc.getTangentAt(i/(NH-1));hwy.push({x:p.x,z:p.z,tx:t.x,tz:t.z,half:7.5,kind:'road',hw:true,i,y:baseH(p.x,p.z)})}
smoothY(hwy,30,6,false);for(let i=0;i<60;i++){const w=1-i/60;hwy[i].y=lerp(hwy[i].y,hwA.y,w);hwy[NH-1-i].y=lerp(hwy[NH-1-i].y,hwB.y,w)}
for(let i=0;i<6;i++){hwy[i].half=4+i*.6;hwy[NH-1-i].half=4+i*.6}
const LZ=Math.round(262*K),NL=1400,land=[];{let wS=null,eS=null;for(const s of road){if(s.x<-150&&(!wS||Math.abs(s.z-LZ)<Math.abs(wS.z-LZ)))wS=s;if(s.x>150&&(!eS||Math.abs(s.z-LZ)<Math.abs(eS.z-LZ)))eS=s}
 const x0=wS.x+2,x1=eS.x-2;for(let i=0;i<NL;i++){const x=x0+(x1-x0)*i/(NL-1);land.push({x,z:LZ,tx:1,tz:0,half:3.4,kind:'road',land:true,i,y:baseH(x,LZ)})}smoothY(land,40,6,false);
 for(let i=0;i<70;i++){const w=1-i/70;land[i].y=lerp(land[i].y,wS.y,w);land[NL-1-i].y=lerp(land[NL-1-i].y,eS.y,w)}
 // Kreuzung mit dem Waldweg: Weg auf Straßenhöhe bringen
 const ly=x=>{const f=(x-x0)/(x1-x0)*(NL-1),i=clamp(Math.floor(f),0,NL-2);return lerp(land[i].y,land[i+1].y,f-i)};for(const s of path){const d=Math.abs(s.z-LZ);if(d<18&&s.x>x0&&s.x<x1)s.y=lerp(s.y,ly(s.x),1-smooth(d/18))}}
slopes(road,true);slopes(path,false);slopes(hwy,false);slopes(land,false);
const CELL=16,buckets=new Map(),key=(a,b)=>a*10007+b;
for(const s of [...road,...path,...hwy,...land]){const k=key(Math.floor(s.x/CELL),Math.floor(s.z/CELL));let b=buckets.get(k);if(!b)buckets.set(k,b=[]);b.push(s)}
function near(x,z){const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);let best=null,be=1e9,bl=0,ba=0;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=buckets.get(key(cx+i,cz+j));if(!b)continue;for(const s of b){const dx=x-s.x,dz=z-s.z,al=dx*s.tx+dz*s.tz;if(al*al>4)continue;const lat=Math.abs(-dx*s.tz+dz*s.tx),e=lat-s.half;if(e<be){be=e;best=s;bl=lat;ba=al}}}
 if(!best)return null;return {s:best,lat:bl,e:be,y:best.y+ba*best.dy}}
function ground(x,z){const b=baseH(x,z),n=near(x,z);if(!n)return {h:b,surf:'grass',e:99};
 const bl=n.s.kind=='road'?11:5;let h=b,surf='grass';if(n.e<bl){const w=n.e<=0?1:1-smooth(n.e/bl);h=b+(n.y-b)*w}
 if(n.e<=0){surf=n.s.kind;h=n.y+(n.s.kind=='road'?.04:.03)}else if(n.s.town&&n.e<3.2){surf='sidewalk';h=n.y+.14}
 return {h,surf,e:n.e,n}}

// ================= Rampen / Sprünge =================
const ramps=[];
function addRamp(s,off,type){const n=[-s.tz,s.tx],x=s.x+n[0]*off,z=s.z+n[1]*off;if(Math.abs(z-LZ)<24)return;const yaw=Math.atan2(s.tx,s.tz);
 const R=type=='kick'?{L:2.6,H:1.05,W:2.2,top:0,down:0}:{L:3.2,H:1.25,W:3.2,top:2.6,down:4.6};ramps.push(Object.assign(R,{x,z,yaw,type,base:ground(x,z).h,dx:s.tx,dz:s.tz}))}
// Rampen entfernt (auf Wunsch)
function rampH(x,z){let best=-1e9;for(const r of ramps){const dx=x-r.x,dz=z-r.z,u=dx*r.dx+dz*r.dz+r.L/2,w=-dx*r.dz+dz*r.dx;if(Math.abs(w)>r.W/2)continue;
 let h=null;if(u>=0&&u<=r.L)h=r.H*Math.pow(u/r.L,1.6);else if(r.type=='table'&&u>r.L&&u<=r.L+r.top)h=r.H;else if(r.type=='table'&&u>r.L+r.top&&u<=r.L+r.top+r.down)h=r.H*(1-smooth((u-r.L-r.top)/r.down));
 if(h!==null)best=Math.max(best,r.base+h)}return best}
function surfH(x,z){const g=ground(x,z),r=rampH(x,z);if(r>g.h){g.h=r;g.surf=g.surf=='road'?'wood':'dirt';g.ramp=true}return g}

await tick('Gelände wird geformt');
// ================= Texturen =================
function asphalt(){const [c,g]=cv(512,1024);const RA=typeof AS!=='undefined'&&AS&&AS.tx&&AS.tx.asph;if(RA){const im=RA.d.image;for(let x=0;x<512;x+=256)for(let y=0;y<1024;y+=256)g.drawImage(im,x,y,256,256);g.fillStyle='rgba(40,40,42,.18)';g.fillRect(0,0,512,1024)}else{g.fillStyle='#3b3c3e';g.fillRect(0,0,512,1024);blobs(g,512,160,['20,20,22','90,90,92','60,58,55'],10,70,.25);noise(g,512,1024,46);
 for(let i=0;i<9000;i++){g.fillStyle=`rgba(${Math.random()<.5?'200,200,200':'15,15,15'},${Math.random()*.35})`;g.fillRect(Math.random()*512,Math.random()*1024,1.5,1.5)}}
 g.fillStyle='rgba(30,30,32,.35)';g.fillRect(150,0,40,1024);g.fillRect(322,0,40,1024);
 g.fillStyle='#e9e9e4';g.fillRect(14,0,10,1024);g.fillRect(488,0,10,1024);g.fillRect(251,0,10,560);
 const n=normalFrom(c,1.2,[1,1]);const t=tex(c);return [t,n]}
function dirtTex(){const [c,g]=cv(512);g.fillStyle='#6d5639';g.fillRect(0,0,512,512);blobs(g,512,260,['60,45,30','125,100,70','80,70,50'],6,40,.5);noise(g,512,512,40);
 for(let i=0;i<500;i++){g.fillStyle=`rgba(${120+Math.random()*80},${110+Math.random()*60},${90+Math.random()*50},.8)`;g.beginPath();g.arc(Math.random()*512,Math.random()*512,1+Math.random()*3,0,7);g.fill()}
 g.fillStyle='rgba(40,30,20,.35)';g.fillRect(150,0,50,512);g.fillRect(312,0,50,512);return [tex(c),normalFrom(c,2,[1,1])]}
function detailTex(){const [c,g]=cv(512);g.fillStyle='#bbb';g.fillRect(0,0,512,512);blobs(g,512,300,['90,90,90','240,240,240'],4,30,.5);noise(g,512,512,60);return [tex(c,[180,180]),normalFrom(c,2.5,[180,180])]}
function grassBlade(){const [c,g]=cv(128,256);g.clearRect(0,0,128,256);for(let i=0;i<60;i++){const x=10+Math.random()*108,h=120+Math.random()*130,w=3+Math.random()*4,lean=(Math.random()-.5)*40;const gr=g.createLinearGradient(0,256,0,256-h);gr.addColorStop(0,'#2d3a17');gr.addColorStop(1,Math.random()<.3?'#b7a75a':'#8aa44a');g.fillStyle=gr;g.beginPath();g.moveTo(x-w,256);g.quadraticCurveTo(x+lean*.5,256-h*.6,x+lean,256-h);g.quadraticCurveTo(x+lean*.5+w*.3,256-h*.6,x+w,256);g.fill()}return tex(c)}
function bark(){const [c,g]=cv(128,512);g.fillStyle='#4a3a2c';g.fillRect(0,0,128,512);for(let i=0;i<120;i++){g.fillStyle=`rgba(${Math.random()<.5?'25,18,12':'110,95,80'},.5)`;g.fillRect(Math.random()*128,Math.random()*512,2+Math.random()*4,20+Math.random()*80)}noise(g,128,512,25);return [tex(c,[1,3]),normalFrom(c,3,[1,3])]}
function needles(){const [c,g]=cv(256);g.fillStyle='#1f3320';g.fillRect(0,0,256,256);for(let i=0;i<3000;i++){g.strokeStyle=`rgba(${30+Math.random()*50},${60+Math.random()*60},${30+Math.random()*30},.9)`;g.lineWidth=1;const x=Math.random()*256,y=Math.random()*256,a=Math.random()*3;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*6,y+Math.sin(a)*6);g.stroke()}return [tex(c,[3,3]),normalFrom(c,3,[3,3])]}
function leaves(){const [c,g]=cv(256);g.fillStyle='#3c5a22';g.fillRect(0,0,256,256);for(let i=0;i<900;i++){g.fillStyle=`rgba(${50+Math.random()*70},${80+Math.random()*70},${25+Math.random()*30},.9)`;g.beginPath();g.ellipse(Math.random()*256,Math.random()*256,3+Math.random()*4,2+Math.random()*2,Math.random()*3,0,7);g.fill()}return [tex(c,[2,2]),normalFrom(c,2,[2,2])]}
function facade(){const [c,g]=cv(512);g.fillStyle='#ccc';g.fillRect(0,0,512,512);noise(g,512,512,18);const [e,eg]=cv(512);eg.fillStyle='#000';eg.fillRect(0,0,512,512);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=x*128+34,Y=y*128+30;g.fillStyle='#2a3038';g.fillRect(X,Y,60,74);g.fillStyle='#8899a8';g.fillRect(X+3,Y+3,54,32);g.fillStyle='#bfb9b0';g.fillRect(X-4,Y+74,68,8);
  if(Math.random()<.35){eg.fillStyle=`rgb(${230+Math.random()*25},${170+Math.random()*50},${90+Math.random()*40})`;eg.fillRect(X+3,Y+3,54,68)}}
 return [tex(c),tex(e)]}
function wood(){const [c,g]=cv(256);g.fillStyle='#8a6a45';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=32){g.fillStyle='rgba(40,28,15,.7)';g.fillRect(0,y,256,2)}for(let i=0;i<200;i++){g.strokeStyle=`rgba(60,40,20,${Math.random()*.3})`;g.beginPath();const y=Math.random()*256;g.moveTo(0,y);g.lineTo(256,y+Math.random()*4-2);g.stroke()}noise(g,256,256,20);return tex(c,[1,1])}
function sideTex(t,bg,fg){const [c,g]=cv(1024,128);g.fillStyle=bg;g.fillRect(0,0,1024,128);g.fillStyle=fg;g.fillRect(0,20,1024,40);g.fillStyle='#fff';g.font='700 46px Outfit,sans-serif';g.textBaseline='middle';g.fillText(t,330,40);const x=tex(c);x.wrapS=x.wrapT=THREE.ClampToEdgeWrapping;return x}

// ================= Himmel / Licht =================
const sky=new Sky();sky.scale.setScalar(1000);const su=sky.material.uniforms;su.turbidity.value=5;su.rayleigh.value=1.4;su.mieCoefficient.value=.006;su.mieDirectionalG.value=.82;
const sunDir=new THREE.Vector3().setFromSphericalCoords(1,(90-11)*D2R,205*D2R);su.sunPosition.value.copy(sunDir);scene.add(sky);
const skyScene=new THREE.Scene();const sky2=new Sky();sky2.scale.setScalar(1000);sky2.material.uniforms.sunPosition.value.copy(sunDir);for(const k of ['turbidity','rayleigh','mieCoefficient','mieDirectionalG'])sky2.material.uniforms[k].value=su[k].value;skyScene.add(sky2);
const envT=A.pmrem.fromScene(skyScene,0,.1,5000).texture;scene.environment=envT;scene.environmentIntensity=.75;
scene.fog=new THREE.FogExp2(0xcfb79a,.0019);
const sun=new THREE.DirectionalLight(0xffd2a1,3.4);sun.castShadow=true;const SH=()=>A.QUAL().sh;sun.shadow.mapSize.set(SH(),SH());const sc=sun.shadow.camera;sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=1;sc.far=300;sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;scene.add(sun,sun.target);
scene.add(new THREE.HemisphereLight(0xbcd0ea,0x4a4030,.55));
A.onQuality=q=>{sun.shadow.mapSize.set(q.sh,q.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}};

// ================= Gelände-Mesh =================
const SIZE=HALF*2,SEG=560,HN=449;const tg=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);tg.rotateX(-Math.PI/2);
const tp=tg.attributes.position,col=new Float32Array(tp.count*3),HM=new Uint16Array(HN*HN*2);const C=new THREE.Color();
for(let i=0;i<tp.count;i++){const x=tp.getX(i),z=tp.getZ(i),g=ground(x,z);tp.setY(i,g.h-(g.surf=='road'?.06:g.surf=='dirt'?.05:0));
 const fm=forestM(x,z),v=fbm(x/25,z/25,3);C.setRGB(.24+v*.12,.33+v*.14,.12+v*.04);
 if(isField(x,z)){const s2=Math.sin(x*.55+z*.22)*.5+.5,crop=fieldM(x*2.5+9,z*2.5)>.5;if(crop)C.setRGB(.52+s2*.1,.45+s2*.07,.19);else C.setRGB(.3+s2*.05,.42+s2*.08,.14)}
 if(fm>.5)C.lerp(new THREE.Color(.17,.16,.09),clamp((fm-.5)*5,0,.8));
 if(g.e<2.2&&g.n&&g.n.s.kind=='road')C.lerp(new THREE.Color(.36,.33,.28),1-g.e/2.2);if(g.e<1.5&&g.n&&g.n.s.kind=='dirt')C.lerp(new THREE.Color(.36,.27,.17),1-Math.max(0,g.e)/1.5);
 col.set([C.r,C.g,C.b],i*3);if(i%1000==0)await tick('Gelände wird geformt '+Math.round(i/tp.count*100)+' %')}
tg.setAttribute('color',new THREE.BufferAttribute(col,3));tg.computeVertexNormals();
const [dT,dN]=detailTex();
const terrain=new THREE.Mesh(tg,new THREE.MeshStandardMaterial({vertexColors:true,map:dT,normalMap:dN,normalScale:new THREE.Vector2(.8,.8),roughness:.95}));terrain.receiveShadow=true;scene.add(terrain);
// Höhen-/Dichte-Karte für Gras (Shader)
for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const x=-HALF+i*2*HALF/(HN-1),z=-HALF+j*2*HALF/(HN-1),g=ground(x,z),fm=forestM(x,z);const rk=g.n&&g.n.s.kind=='road',sm=rk?(g.n.s.hw?6:4.5):2;let d=g.e>sm?Math.min(1,(g.e-sm)/(rk?12:6)):0;if(g.surf=='sidewalk')d=0;if(g.n&&g.n.s.area&&g.e<18)d=0;if(fm>.62)d*=.45;
 HM[(j*HN+i)*2]=THREE.DataUtils.toHalfFloat(g.h);HM[(j*HN+i)*2+1]=THREE.DataUtils.toHalfFloat(d)}
const hTex=new THREE.DataTexture(HM,HN,HN,THREE.RGFormat,THREE.HalfFloatType);hTex.minFilter=hTex.magFilter=THREE.LinearFilter;hTex.needsUpdate=true;

await tick('Echte 3D-Modelle werden geladen');
// ================= Poly-Haven-Assets (CC0): Billboards aus 12 Blickwinkeln + vereinfachte Meshes =================
const AS=await (async()=>{const bases=[new URL('../assets/',import.meta.url).href,'https://cdn.jsdelivr.net/gh/maximjarosch421-boop/s5-werkstatt@66fb85979da5c6e76a5d53a78f520cc66d6d083b/app/assets/'];
 for(const base of bases){try{const r=await fetch(base+'assets.json');if(!r.ok)continue;const meta=await r.json();
  const img=async(f,lin)=>{const rr=await fetch(base+f);if(!rr.ok)throw new Error(f);const bm=await createImageBitmap(await rr.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});const t=new THREE.Texture(bm);t.flipY=false;t.colorSpace=lin?THREE.NoColorSpace:THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;return t};
  const imp={};await Promise.all(Object.entries(meta.imp).map(async([k,m])=>{const [c,n]=await Promise.all([img(k+'_col.webp'),img(k+'_nor.webp',true)]);imp[k]={...m,col:c,nor:n}}));
  const gl=new GLTFLoader(),mesh={};await Promise.all(Object.keys(meta.mesh).map(async k=>{const g=await gl.loadAsync(base+k+'.glb').catch(()=>gl.loadAsync(base+k+'.gltf.json'));let mm=null;g.scene.traverse(o=>{if(o.isMesh&&!mm)mm=o});if(mm){mm.updateWorldMatrix(true,false);const geo=mm.geometry.clone().applyMatrix4(mm.matrixWorld);geo.computeBoundingBox();mesh[k]={geo,mat:mm.material,...meta.mesh[k]}}}));
  const fac={},tx={};if(meta.fac){await Promise.all(Object.entries(meta.fac).map(async([k,m])=>{const [c,n,o]=await Promise.all([img('fac_'+k+'_col.webp'),img('fac_'+k+'_nor.webp',true),img('fac_'+k+'_orm.webp',true)]);fac[k]={...m,col:c,nor:n,orm:o}}))}
  if(meta.tex){await Promise.all(meta.tex.map(async k=>{const [d,n,a]=await Promise.all([img(k+'_diff.webp'),img(k+'_nor.webp',true),img(k+'_arm.webp',true)]);for(const t of [d,n,a])t.wrapS=t.wrapT=THREE.RepeatWrapping;tx[k]={d,n,a}}))}
  return {imp,mesh,rider:null,fac,tx}}catch(e){console.warn('Assets',base,e)}}return null})();
// Detailliertes E-Roller-Modell (Blick +x), Geometrie pro Material zusammengefasst
function scooterTemplate(big){const P={paint:[],dark:[],metal:[],rubber:[],acc:[],lightW:[],lightR:[],grip:[]};const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const put=(k,g,p,r,s)=>{if(r)g.rotateX(r[0]||0),g.rotateY(r[1]||0),g.rotateZ(r[2]||0);if(s)g.scale(...s);if(p)g.translate(...p);for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));P[k].push(g.index?g.toNonIndexed():g)};
 const tube=(k,a,b,r,seg=10)=>{const A=V(...a),B=V(...b),L=A.distanceTo(B),g=new THREE.CylinderGeometry(r,r,L,seg);const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize());g.applyQuaternion(q);const m=A.clone().add(B).multiplyScalar(.5);g.translate(m.x,m.y,m.z);put(k,g)};
 const coil=(k,a,b,r,turns,w)=>{const A=V(...a),B=V(...b),dir=B.clone().sub(A),L=dir.length();dir.normalize();const pts=[];for(let i=0;i<=turns*16;i++){const t=i/(turns*16),an=t*turns*Math.PI*2;pts.push(V(Math.cos(an)*r,t*L,Math.sin(an)*r))}
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),turns*16,w,5,false);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir));g.translate(A.x,A.y,A.z);put(k,g)};
 const S=big?1.12:1,R=big?.142:.125,TW=big?.07:.055,dY=R+.11,dL=big?.66:.58,dW=big?.24:.19,wx=big?.5:.43;
 // Trittbrett mit Griptape, Akkuwanne, LED-Leisten
 put('paint',new RoundedBoxGeometry(dL,.07,dW,3,.025),[0,dY,0]);put('grip',new THREE.BoxGeometry(dL-.06,.008,dW-.03),[-.01,dY+.037,0]);put('dark',new RoundedBoxGeometry(dL-.06,.05,dW-.04,2,.015),[0,dY-.055,0]);
 for(const s of [-1,1])put('acc',new THREE.BoxGeometry(dL-.1,.012,.006),[0,dY-.01,s*(dW/2+.002)]);
 // Hinten: Schwinge + Feder
 for(const s of [-1,1]){tube('paint',[-dL/2+.02,dY,s*.07],[-wx,R,s*.07],.022*S);put('paint',new THREE.BoxGeometry(.12,.05,.012),[-dL/2-.02,dY+.01,s*.075],[0,0,.5])}
 coil('metal',[-wx+.06,R+.05,0],[-dL/2+.06,dY+.12,0],.032*S,7,.006);tube('dark',[-wx+.06,R+.05,0],[-dL/2+.06,dY+.12,0],.014);
 // Vorne: Lenkkopf, Schwinge + Feder
 const hx=dL/2+.04;put('paint',new RoundedBoxGeometry(.09,.16,.12,2,.02),[hx,dY+.06,0]);
 for(const s of [-1,1])tube('paint',[hx+.02,dY+.02,s*.07],[wx,R,s*.07],.022*S);coil('metal',[wx-.05,R+.05,0],[hx+.05,dY+.12,0],.03*S,6,.006);
 // Lenkstange (leicht nach hinten geneigt), Klappmechanismus
 const top=big?1.13:1.06,sx=hx+.03;tube('paint',[sx,dY+.1,0],[sx-.05,top,0],.026*S,14);put('metal',new THREE.BoxGeometry(.07,.06,.07),[sx-.004,dY+.18,0]);tube('dark',[sx-.002,dY+.22,0],[sx-.01,dY+.3,0],.03*S,12);
 // Lenker, Griffe, Hebel, Display, Gas
 const hw=big?.34:.29;tube('dark',[sx-.05,top,-hw],[sx-.05,top,hw],.014,10);for(const s of [-1,1]){tube('rubber',[sx-.05,top,s*(hw-.11)],[sx-.05,top,s*hw],.02,12);tube('metal',[sx-.035,top+.01,s*(hw-.13)],[sx+.03,top-.01,s*(hw-.03)],.006,6)}
 put('dark',new RoundedBoxGeometry(.07,.025,.1,2,.008),[sx-.05,top+.03,0],[0,0,-.4]);put('acc',new THREE.BoxGeometry(.05,.003,.07),[sx-.05,top+.044,0],[0,0,-.4]);put('dark',new THREE.BoxGeometry(.03,.04,.03),[sx-.03,top-.01,.18]);
 // Scheinwerfer (doppelt), Rücklicht
 for(const s of [-1,1]){put('dark',new THREE.CylinderGeometry(.035,.035,.04,16),[sx+.025,dY+.42,s*.045],[0,0,Math.PI/2]);put('lightW',new THREE.CylinderGeometry(.03,.03,.005,16),[sx+.046,dY+.42,s*.045],[0,0,Math.PI/2])}
 put('lightR',new THREE.BoxGeometry(.012,.025,.09),[-dL/2-.005,dY+.005,0]);
 // Räder: Reifen mit Profil, Felge, Bremsscheibe, Nabenmotor, Schutzblech
 for(const x of [wx,-wx]){const t=new THREE.TorusGeometry(R-TW*.45,TW*.5,12,40);put('rubber',t,[x,R,0]);for(let i=0;i<40;i++){const a=i/40*Math.PI*2;put('rubber',new THREE.BoxGeometry(.012,.008,TW*.9),[x+Math.cos(a)*(R+.002),R+Math.sin(a)*(R+.002),0],[0,0,a])}
  put('dark',new THREE.CylinderGeometry(R-TW*.85,R-TW*.85,TW*.85,24),[x,R,0],[Math.PI/2,0,0]);put('metal',new THREE.CylinderGeometry(R*.62,R*.62,.004,28),[x,R,.045],[Math.PI/2,0,0]);put('metal',new THREE.CylinderGeometry(.05,.05,TW*1.05,16),[x,R,0],[Math.PI/2,0,0]);
  put('dark',new THREE.BoxGeometry(.035,.04,.025),[x+.03,R+R*.6,.05]);
  const f=new THREE.TorusGeometry(R+.03,.01,6,24,Math.PI*.5);f.scale(1,1,4.5);put('dark',f,[x,R,0],[0,0,x>0?Math.PI*.3:Math.PI*.2])}
 // Ständer
 tube('dark',[-.1,dY-.07,-.09],[-.2,.02,-.17],.009);
 const out={};for(const k in P)if(P[k].length)out[k]=mergeGeometries(P[k]);out.dims={deckY:dY+.04,barX:sx-.05,barY:top,hw,wx,R};return out}
function scooterMaterials(col,acc){return {paint:new THREE.MeshPhysicalMaterial({color:col,metalness:.35,roughness:.32,clearcoat:.9,clearcoatRoughness:.08}),dark:new THREE.MeshStandardMaterial({color:0x121314,roughness:.55,metalness:.2}),metal:new THREE.MeshStandardMaterial({color:0xb9bcc2,metalness:.95,roughness:.28}),
 rubber:new THREE.MeshStandardMaterial({color:0x0c0c0c,roughness:.92}),grip:new THREE.MeshStandardMaterial({color:0x1a1a1a,roughness:1}),acc:new THREE.MeshStandardMaterial({color:acc,emissive:acc,emissiveIntensity:1.2,roughness:.4}),
 lightW:new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff4e0,emissiveIntensity:2}),lightR:new THREE.MeshStandardMaterial({color:0xff2020,emissive:0xff1010,emissiveIntensity:1.6})}}

// Bringt ein Mixamo-Skelett in Fahrhaltung (Blick +x) und backt die Pose in statische Geometrie.
// opt: {deckY, feet:[[x,z],[x,z]] (vorne, hinten), hands:[[x,y,z],[x,y,z]] (links,rechts), height}
function poseRider(gltfScene,opt){
 const root=gltfScene;root.updateMatrixWorld(true);
 let sk=null;root.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o});const bones={};sk.skeleton.bones.forEach(b=>bones[b.name.replace(/^mixamorig:?/,'')]=b);
 // Ausgangshöhe messen und skalieren
 const hips=bones.Hips,head=bones.HeadTop_End||bones.Head;const wp=b=>b.getWorldPosition(new THREE.Vector3());
 const H0=wp(head).y-Math.min(wp(bones.LeftFoot).y,wp(bones.RightFoot).y)+.08;const sc=(opt.height||1.74)/H0;
 root.scale.setScalar(root.scale.x*sc);root.rotation.y=Math.PI/2;root.updateMatrixWorld(true);
 const aim=(bone,child,target)=>{bone.updateMatrixWorld(true);const b=wp(bone),c=wp(child);const cur=c.sub(b).normalize(),des=target.clone().sub(b).normalize();
  const q=new THREE.Quaternion().setFromUnitVectors(cur,des);const bq=bone.getWorldQuaternion(new THREE.Quaternion());const pq=bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(q.multiply(bq)));bone.updateMatrixWorld(true)};
 const len=(a,b)=>wp(a).distanceTo(wp(b));
 // Hüfte über die Füße setzen
 const legL=len(bones.LeftUpLeg,bones.LeftLeg)+len(bones.LeftLeg,bones.LeftFoot);const ankle=.08*sc*0+.085;
 const fx=(opt.feet[0][0]+opt.feet[1][0])/2;const hipY=opt.deckY+ankle+legL*.985;
 const hp=wp(hips);root.position.x+=fx-.02-hp.x;root.position.y+=hipY-hp.y;root.position.z+=-hp.z;root.updateMatrixWorld(true);
 // Oberkörper leicht nach vorn
 const fwdAxis=new THREE.Vector3(0,0,1);
 for(const [n,a] of [['Spine',.10],['Spine1',.08],['Spine2',.06]]){const b=bones[n];if(!b)continue;const pq=b.parent.getWorldQuaternion(new THREE.Quaternion());const wq=b.getWorldQuaternion(new THREE.Quaternion());const r=new THREE.Quaternion().setFromAxisAngle(fwdAxis,-a);b.quaternion.copy(pq.clone().invert().multiply(r.multiply(wq)));b.updateMatrixWorld(true)}
 // Beine: Knie leicht vor, Fuß auf das Brett
 const two=(a,b,c,T,pole)=>{const S=wp(a),l1=len(a,b),l2=len(b,c);let d=Math.min(S.distanceTo(T),l1+l2-1e-3);const dir=T.clone().sub(S).normalize();const along=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-along*along));
  const p=pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();const E=S.clone().add(dir.multiplyScalar(along)).add(p.multiplyScalar(h));aim(a,b,E);aim(b,c,T)};
 [['Left',opt.feet[0],-1],['Right',opt.feet[1],1]].forEach(([s,f,zs],i)=>{const T=new THREE.Vector3(f[0],opt.deckY+ankle,f[1]);two(bones[s+'UpLeg'],bones[s+'Leg'],bones[s+'Foot'],T,new THREE.Vector3(1,0,zs*.04));
  const toe=bones[s+'ToeBase'];if(toe){aim(bones[s+'Foot'],toe,new THREE.Vector3(f[0]+.16,opt.deckY+.03,f[1]+zs*.02))}});
 // Arme zu den Griffen
 [['Left',opt.hands[0],-1],['Right',opt.hands[1],1]].forEach(([s,h,zs])=>{const T=new THREE.Vector3(...h);two(bones[s+'Arm'],bones[s+'ForeArm'],bones[s+'Hand'],T,new THREE.Vector3(-.35,-1,zs*.9));
  const mid=bones[s+'HandMiddle1'];if(mid)aim(bones[s+'Hand'],mid,T.clone().add(new THREE.Vector3(.06,-.02,zs*.06)));
  // Finger um den Griff
  for(const f of ['Index','Middle','Ring','Pinky'])for(let k=1;k<=3;k++){const b=bones[s+'Hand'+f+k];if(!b)continue;const pq=b.parent.getWorldQuaternion(new THREE.Quaternion()),wq=b.getWorldQuaternion(new THREE.Quaternion());const r=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,zs),-1.05);b.quaternion.copy(pq.invert().multiply(r.multiply(wq)));b.updateMatrixWorld(true)}});
 // Kopf leicht nach vorne schauen
 root.updateMatrixWorld(true);
 // Pose in statische Geometrie backen (Kopf separat für die Ego-Sicht)
 const out=[];const headIdx=new Set(['Head','HeadTop_End','Neck','LeftEye','RightEye'].map(n=>bones[n]).filter(Boolean).map(b=>sk.skeleton.bones.indexOf(b)));
 root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();const g=o.geometry,pos=g.attributes.position,nor=g.attributes.normal,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
  const P=new Float32Array(pos.count*3),N=new Float32Array(pos.count*3),v=new THREE.Vector3(),n=new THREE.Vector3(),isHead=new Uint8Array(pos.count);
  const nm=new THREE.Matrix3();
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);o.applyBoneTransform(i,v);v.applyMatrix4(o.matrixWorld);P.set([v.x,v.y,v.z],i*3);
   // Normale: gewichtete Bone-Matrizen
   n.fromBufferAttribute(nor,i);const m=new THREE.Matrix4().set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let best=-1,bw=0;
   for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(!w)continue;const bi=si.getComponent(i,k);if(w>bw){bw=w;best=bi}const bm=new THREE.Matrix4().multiplyMatrices(o.skeleton.bones[bi].matrixWorld,o.skeleton.boneInverses[bi]);for(let e=0;e<16;e++)m.elements[e]+=bm.elements[e]*w}
   nm.getNormalMatrix(m.premultiply(new THREE.Matrix4().copy(o.matrixWorld).invert()).premultiply(o.matrixWorld));n.applyMatrix3(nm).normalize();N.set([n.x,n.y,n.z],i*3);isHead[i]=headIdx.has(best)?1:0}
  for(const part of [0,1]){const idx=[];const I=g.index;for(let t=0;t<I.count;t+=3){const a=I.getX(t),b=I.getX(t+1),c=I.getX(t+2);const h=(isHead[a]+isHead[b]+isHead[c])>=2?1:0;if(h===part)idx.push(a,b,c)}
   if(!idx.length)continue;const ng=new THREE.BufferGeometry();ng.setAttribute('position',new THREE.BufferAttribute(P,3));ng.setAttribute('normal',new THREE.BufferAttribute(N,3));if(g.attributes.uv)ng.setAttribute('uv',g.attributes.uv);ng.setIndex(idx);
   // Material-Gruppen grob beibehalten: nur ein Material pro Mesh angenommen
   out.push({geo:ng,mat:o.material,head:!!part})}});
 return out}

// Fertige Vorlagen: Roller + Fahrer in Pose (Geometrie wird von allen NPCs geteilt)
const NT=(()=>{const mk=big=>{const T=scooterTemplate(big),d=T.dims;let rd=null;if(AS&&AS.rider){try{rd=poseRider(skClone(AS.rider),{deckY:d.deckY,feet:[[.1,-.07],[-.17,.07]],hands:[[d.barX+.01,d.barY+.02,-(d.hw-.05)],[d.barX+.01,d.barY+.02,d.hw-.05]],height:big?1.8:1.74})}catch(e){console.warn('Pose',e)}}return {T,rd}};return {std:mk(false),big:mk(true)}})();
function npcScooterT(col,acc,big){const t=big?NT.big:NT.std,M=scooterMaterials(col,acc||[0xff6a13,0x00c8ff,0xffffff,0x40ff70][Math.floor(Math.random()*4)]),g=new THREE.Group();
 for(const k in M)if(t.T[k]){const m=new THREE.Mesh(t.T[k],M[k]);m.castShadow=k!='acc'&&k!='lightW'&&k!='lightR';g.add(m)}
 // klassische Fahrer-Figur, an Brett und Lenker angepasst
 {const d=t.T.dims,dy=d.deckY-.2,jc=new THREE.MeshStandardMaterial({color:[0x2a5d3c,0x6b2a2a,0x2a3d6b,0x444444,0xb0702a][Math.floor(Math.random()*5)],roughness:.8}),jn=new THREE.MeshStandardMaterial({color:0x2c3c58,roughness:.9}),sk=new THREE.MeshStandardMaterial({color:0xc9a07f,roughness:.7}),sh=new THREE.MeshStandardMaterial({color:0xeeeeee,roughness:.6});
  const lim=(a,b,rd,mt)=>{const A_=new THREE.Vector3(...a),B=new THREE.Vector3(...b),Ln=A_.distanceTo(B),o=new THREE.Mesh(new THREE.CapsuleGeometry(rd,Math.max(.01,Ln-2*rd),3,8),mt);o.position.copy(A_).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A_).normalize());o.castShadow=true;g.add(o)};
  for(const s of [1,-1]){const fx=s>0?.08:-.14;lim([fx,.21+dy,.05*s],[-.04,.98+dy,.09*s],.06,jn);const so=new THREE.Mesh(new THREE.BoxGeometry(.24,.07,.09),sh);so.position.set(fx+.04,d.deckY+.035,.05*s);g.add(so);
   lim([.02,1.42+dy,.17*s],[(.02+d.barX)/2,(1.42+dy+d.barY)/2-.08,(.17+d.hw-.05)/2*s],.045,jc);lim([(.02+d.barX)/2,(1.42+dy+d.barY)/2-.08,(.17+d.hw-.05)/2*s],[d.barX,d.barY,(d.hw-.08)*s],.04,jc);const hd=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),sk);hd.position.set(d.barX,d.barY,(d.hw-.08)*s);g.add(hd)}
  lim([-.04,1.0+dy,0],[.02,1.43+dy,0],.16,jc);const hd=new THREE.Mesh(new THREE.SphereGeometry(.11,14,10),sk);hd.position.set(.04,1.62+dy,0);g.add(hd);
  const hm=new THREE.Mesh(new THREE.SphereGeometry(.125,14,10,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshPhysicalMaterial({color:[0xffffff,0xff6a13,0x111111,0x2266ff][Math.floor(Math.random()*4)],roughness:.25,clearcoat:1}));hm.position.set(.03,1.64+dy,0);g.add(hm)}
 return g}
// Billboard-Wald: jede Instanz zeigt die passende der 12 Ansichten, mit echter Normal-Map (Licht + Schatten)
function impostors(a,list){if(!list.length)return null;const pl=new THREE.PlaneGeometry(1,1);pl.translate(0,.5,0);
 const ig=new THREE.InstancedBufferGeometry();ig.index=pl.index;for(const k of ['position','uv','normal'])ig.setAttribute(k,pl.attributes[k]);ig.instanceCount=list.length;
 const P=new Float32Array(list.length*3),S=new Float32Array(list.length*2);list.forEach((t,i)=>{P[i*3]=t[0];P[i*3+1]=t[1]-.08;P[i*3+2]=t[2];S[i*2]=t[3]/a.h;S[i*2+1]=t[4]});
 ig.setAttribute('aPos',new THREE.InstancedBufferAttribute(P,3));ig.setAttribute('aSY',new THREE.InstancedBufferAttribute(S,2));
 const U={uAt:{value:new THREE.Vector4(a.cols,a.rows,a.frames,0)},uWH:{value:new THREE.Vector2(a.w,a.h)}};
 const VH='attribute vec3 aPos;attribute vec2 aSY;uniform vec4 uAt;uniform vec2 uWH;\nfloat impPhi(){vec3 d=cameraPosition-aPos;return atan(d.x,d.z);}\nvec2 impUV(vec2 q){float lp=impPhi()-aSY.y;float F=uAt.z;float fi=mod(floor(lp/6.2831853*F+.5),F);float cx=mod(fi,uAt.x),cy=floor(fi/uAt.x);return vec2((cx+q.x)/uAt.x,1.-(cy+1.-q.y)/uAt.y);}';
 const patch=(sh,depth)=>{Object.assign(sh.uniforms,U);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+VH)
  .replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=impUV(uv);\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=impUV(uv);\n#endif')
  .replace('#include <begin_vertex>','float ph=impPhi();vec3 transformed=aPos+vec3(cos(ph),0.,-sin(ph))*position.x*uWH.x*aSY.x+vec3(0.,position.y*uWH.y*aSY.x,0.);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>','diffuseColor.a=(diffuseColor.a-.38)/max(fwidth(diffuseColor.a),1e-4)+.5;if(diffuseColor.a<.5)discard;');
  if(!depth)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','float ph0=impPhi();vec3 objectNormal=normalize(vec3(sin(ph0),.25,cos(ph0)));')};
 const m=new THREE.MeshStandardMaterial({map:a.col,normalMap:a.nor,alphaTest:.42,roughness:.92,metalness:0,side:THREE.DoubleSide});m.onBeforeCompile=sh=>patch(sh,false);
 const mesh=new THREE.Mesh(ig,m);mesh.frustumCulled=false;mesh.receiveShadow=true;
 if(A.QUAL().tsh){const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:a.col,alphaTest:.42,side:THREE.DoubleSide});dm.onBeforeCompile=sh=>patch(sh,true);mesh.customDepthMaterial=dm;mesh.castShadow=true}
 scene.add(mesh);return mesh}
// Liste auf mehrere Varianten verteilen
function impSet(keys,list){const by=keys.map(()=>[]);for(const t of list)by[Math.floor(hash(t[0]*.37,t[2]*.71)*keys.length)%keys.length].push(t);keys.forEach((k,i)=>{if(AS.imp[k])impostors(AS.imp[k],by[i])})}
function meshSet(k,list,size){const a=AS.mesh[k];if(!a||!list.length)return;const bb=a.geo.boundingBox,ms=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);const im=new THREE.InstancedMesh(a.geo,a.mat,list.length),o=new THREE.Object3D();
 list.forEach(([x,y,z,s,yaw,tilt],i)=>{o.position.set(x,y-(size?s*.12:.1),z);o.rotation.set(tilt||0,yaw,0);o.scale.setScalar(size?s/ms:s);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.castShadow=A.QUAL().tsh;im.receiveShadow=true;scene.add(im);return im}


await tick('Asphalt wird gegossen');
// ================= Straßen-Mesh =================
function ribbon(arr,closed,half,yOff,vScale,mat,extra=0){const n=arr.length+(closed?1:0),pos=[],uv=[],idx=[];let dist=0;
 for(let k=0;k<n;k++){const s=arr[k%arr.length],nx=-s.tz,nz=s.tx;if(k>0){const q=arr[(k-1)%arr.length];dist+=Math.hypot(s.x-q.x,s.z-q.z)}
  for(const [side,u] of [[-1,0],[1,1]]){const w=half+extra;pos.push(s.x+nx*w*side,s.y+yOff,s.z+nz*w*side);uv.push(u,dist/vScale)}
  if(k<n-1)idx.push(k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m}
const [aT,aN]=asphalt();
ribbon(road,true,4,.04,10,new THREE.MeshStandardMaterial({map:aT,normalMap:aN,normalScale:new THREE.Vector2(.5,.5),roughness:.82,metalness:0}));
const [drT,drN]=dirtTex();
{const [c,g]=cv(512,1024);g.fillStyle='#3d3e40';g.fillRect(0,0,512,1024);blobs(g,512,200,['20,20,22','90,90,92'],10,70,.25);noise(g,512,1024,40);
 g.fillStyle='#ececE6';g.fillRect(16,0,9,1024);g.fillRect(487,0,9,1024);g.fillRect(251,0,4,1024);g.fillRect(259,0,4,1024);for(const x of [133,374])for(let y=0;y<1024;y+=512)g.fillRect(x,y,7,300);
 ribbon(hwy,false,7.5,.045,24,new THREE.MeshStandardMaterial({map:tex(c),normalMap:normalFrom(c,1.2,[1,1]),roughness:.8}));
 // Leitplanken
 const rail=[];for(let i=30;i<NH-30;i+=3){const s=hwy[i],q=hwy[i+3],L2=Math.hypot(q.x-s.x,q.z-s.z),yaw=Math.atan2(s.tx,s.tz);for(const side of [-1,1]){const ox=-s.tz*side*8.1,oz=s.tx*side*8.1;
  const b=new THREE.BoxGeometry(.06,.3,L2+.05);b.rotateY(yaw);b.translate(s.x+ox+s.tx*L2/2,s.y+.62,s.z+oz+s.tz*L2/2);rail.push(b);const p=new THREE.BoxGeometry(.1,.7,.1);p.translate(s.x+ox*1.01,s.y+.35,s.z+oz*1.01);rail.push(p)}}
 const rm=new THREE.Mesh(mergeGeometries(rail),new THREE.MeshStandardMaterial({color:0xb8bcc2,metalness:.85,roughness:.35}));rm.castShadow=true;scene.add(rm)}
ribbon(land,false,3.4,.045,10,new THREE.MeshStandardMaterial({map:aT,normalMap:aN,normalScale:new THREE.Vector2(.5,.5),roughness:.84}));
{// Leitpfosten alle 50 m (schwarz-weiß mit Reflektor), Streuobst, Schilder
 const pw=[],pb=[],pr=[];for(let i=20;i<NL-20;i+=Math.round(50/(Math.abs(land[NL-1].x-land[0].x)/NL))){const s=land[i];for(const side of [-1,1]){const z=s.z+side*4.4;const w=new THREE.BoxGeometry(.12,1,.12);w.translate(s.x,s.y+.5,z);pw.push(w);const b=new THREE.BoxGeometry(.125,.25,.125);b.translate(s.x,s.y+.86,z);pb.push(b);const re=new THREE.BoxGeometry(.13,.12,.04);re.translate(s.x,s.y+.78,z-side*.05);pr.push(re)}}
 scene.add(new THREE.Mesh(mergeGeometries(pw),new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.6})),new THREE.Mesh(mergeGeometries(pb),new THREE.MeshStandardMaterial({color:0x111111,roughness:.6})),new THREE.Mesh(mergeGeometries(pr),new THREE.MeshStandardMaterial({color:0xff8a00,emissive:0xff6a00,emissiveIntensity:.6})))}
ribbon(path,false,1.7,.03,4,new THREE.MeshStandardMaterial({map:drT,normalMap:drN,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1}));
// Gehwege in der Stadt
const townIdx=road.filter(s=>s.town).map(s=>s.i);
{const [sw,swg]=cv(256);swg.fillStyle='#8c8a86';swg.fillRect(0,0,256,256);noise(swg,256,256,20);swg.strokeStyle='#6a6864';swg.lineWidth=3;for(let i=0;i<=256;i+=64){swg.beginPath();swg.moveTo(i,0);swg.lineTo(i,256);swg.moveTo(0,i);swg.lineTo(256,i);swg.stroke()}
 const swM=new THREE.MeshStandardMaterial({map:tex(sw),normalMap:normalFrom(sw,2,[1,1]),roughness:.9});
 const seg=road.filter(s=>s.town);for(const side of [-1,1]){const pos=[],uv=[],idx=[];let k=0;for(const s of seg){const nx=-s.tz*side,nz=s.tx*side;for(const [w,u] of [[4,0],[7.2,1]]){pos.push(s.x+nx*w,s.y+.14,s.z+nz*w);uv.push(u*1.6,k*.6)}if(k<seg.length-1)idx.push(...(side>0?[k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2]:[k*2,k*2+2,k*2+1,k*2+1,k*2+2,k*2+3]));k++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,swM);m.receiveShadow=true;scene.add(m);
  const cg=[];for(let i=0;i<seg.length-1;i+=1){const s=seg[i],nx=-s.tz*side,nz=s.tx*side;const b=new THREE.BoxGeometry(.15,.16,1.25);b.rotateY(Math.atan2(s.tx,s.tz));b.translate(s.x+nx*4.05,s.y+.07,s.z+nz*4.05);cg.push(b)}
  const curb=new THREE.Mesh(mergeGeometries(cg),new THREE.MeshStandardMaterial({color:0xa3a19c,roughness:.8}));curb.receiveShadow=true;scene.add(curb)}}


// ================= Häuser aus echten Fassaden-Modulen (Poly Haven, CC0) =================
const FBd=AS&&AS.fac&&AS.fac.apt?(()=>{const L={};const get=k=>L[k]||(L[k]={p:[],n:[],u:[],i:[]});const up=new THREE.Vector3(0,1,0);
 const quad=(k,a,b,c,d,N,uv)=>{const G=get(k),o=G.p.length/3;for(const v of [a,b,c,d]){G.p.push(v.x,v.y,v.z);G.n.push(N.x,N.y,N.z)}G.u.push(uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3]);G.i.push(o,o+1,o+2,o,o+2,o+3)};
 const tri=(k,a,b,c,N,ua,ub,uc)=>{const G=get(k),o=G.p.length/3;for(const v of [a,b,c]){G.p.push(v.x,v.y,v.z);G.n.push(N.x,N.y,N.z)}G.u.push(...ua,...ub,...uc);G.i.push(o,o+1,o+2)};
 const cellUV=(kit,col,row,wc=1)=>{const f=AS.fac[kit],C=f.cell,e=.6;return [(col*C+e)/f.w,1-((row+1)*C-e)/f.h,((col+wc)*C-e)/f.w,1-(row*C+e)/f.h]};
 const stripUV=(kit,t)=>{const f=AS.fac[kit],C=f.cell,y=f.tints*C;return [(t*C+1)/f.w,1-(y+119)/f.h,((t+1)*C-1)/f.w,1-(y+1)/f.h]};
 // b: {x,z,yaw,front(+1/-1 = lokale x-Seite zur Straße),W(Achsen entlang Straße),D,floors,y0,kit,tint,roof:'flat'|'gable'}
 function add(b){const cy=Math.cos(b.yaw),sy=Math.sin(b.yaw);const toW=(lx,ly,lz)=>new THREE.Vector3(b.x+lx*cy+lz*sy,b.y0+ly,b.z-lx*sy+lz*cy);
  const nb=b.W/3,nd=b.D/3,H=b.floors*3,kit=b.kit,t=b.tint,rnd=(i)=>hash(b.x*.13+i*7.1,b.z*.11+i*3.3);
  const style=kit=='apt'?3+Math.floor(rnd(1)*4):3+Math.floor(rnd(1)*4);
  const faces=[[1,0,b.D/2,b.W],[-1,0,b.D/2,b.W],[0,1,b.W/2,b.D],[0,-1,b.W/2,b.D]];
  faces.forEach(([nx,nz,off,len],fi)=>{const Nl=new THREE.Vector3(nx,0,nz),R_=up.clone().cross(Nl);const Nw=new THREE.Vector3(Nl.x*cy+Nl.z*sy,0,-Nl.x*sy+Nl.z*cy);
   const n=Math.round(len/3),front=nz==0&&nx==b.front;const P=(k,y)=>{const lx=Nl.x*off+R_.x*(-len/2+k*3),lz=Nl.z*off+R_.z*(-len/2+k*3);return toW(lx,y,lz)};
   // Sockel unter der Erde (gegen Lücken am Hang)
   for(let k=0;k<n;k++)quad(kit,P(k,-3),P(k+1,-3),P(k+1,0),P(k,0),Nw,cellUV(kit,7,t));
   for(let f=0;f<b.floors;f++){for(let k=0;k<n;k++){let col;
     if(f==0){if(kit=='fab'){if(front&&k+1<n&&rnd(k+20)<.55){quad(kit,P(k,0),P(k+2,0),P(k+2,3),P(k,3),Nw,cellUV(kit,0,t,2));k++;continue}col=front&&rnd(k+40)<.25?2:(rnd(k+60)<.5?3:7)}
      else col=front?(k==Math.floor(n/2)?(rnd(5)<.5?0:1):2):(rnd(k+9)<.6?2:7)}
     else col=(kit=='apt'?(rnd(k*3+f+80)<.12?7:style):(rnd(k+f*5+90)<.15?7:style));
     quad(kit,P(k,f*3),P(k+1,f*3),P(k+1,f*3+3),P(k,f*3+3),Nw,cellUV(kit,col,t))}}
   // Dachkante
   if(b.roof!='gable'){const o=Nw.clone().multiplyScalar(.06);const s=stripUV(kit,t);for(let k=0;k<n;k++){const a=P(k,H).add(o),c=P(k+1,H).add(o);quad(kit,a,c,P(k+1,H+.7).add(o),P(k,H+.7).add(o),Nw,s)}}
   else if(nx!=0){}
   else{// Giebeldreieck
    const hh=b.D*.42,L0=P(0,H),R0=P(n,H),T0=P(n/2,H+hh);const u=cellUV(kit,7,t);tri(kit,L0,R0,T0,Nw,[u[0],u[1]],[u[2],u[1]],[(u[0]+u[2])/2,u[3]])}});
  // Dach
  if(b.roof=='gable'){const hh=b.D*.42,e=.45,wz=b.W/2+.35,A1=toW(b.D/2+e,H-.3,-wz),B1=toW(b.D/2+e,H-.3,wz),C1=toW(0,H+hh,wz),D1=toW(0,H+hh,-wz),A2=toW(-b.D/2-e,H-.3,wz),B2=toW(-b.D/2-e,H-.3,-wz);
   const sl=Math.hypot(b.D/2+e,hh+.3)/2,wl=(wz*2)/2;for(const [p,q,rr,s,sg] of [[A1,B1,C1,D1,1],[A2,B2,D1,C1,-1]]){const N=new THREE.Vector3().subVectors(s,p).cross(new THREE.Vector3().subVectors(q,p)).normalize();quad('roof',p,q,rr,s,N,[0,0,wl,sl])}}
  else{const c=[toW(b.D/2,H+.02,-b.W/2),toW(b.D/2,H+.02,b.W/2),toW(-b.D/2,H+.02,b.W/2),toW(-b.D/2,H+.02,-b.W/2)];quad('flat',c[0],c[1],c[2],c[3],new THREE.Vector3(0,1,0),[0,0,b.D/4,b.W/4])}}
 function build(){const mats={};for(const k of ['apt','fab'])if(AS.fac[k]){const f=AS.fac[k];mats[k]=new THREE.MeshStandardMaterial({map:f.col,normalMap:f.nor,roughnessMap:f.orm,metalnessMap:f.orm,roughness:1,metalness:1,envMapIntensity:1.2})}
  const T=AS.tx||{};if(T.roof)mats.roof=new THREE.MeshStandardMaterial({map:T.roof.d,normalMap:T.roof.n,roughnessMap:T.roof.a,roughness:1,side:THREE.DoubleSide});else mats.roof=new THREE.MeshStandardMaterial({color:0x7a3424,roughness:.8,side:THREE.DoubleSide});
  if(T.flat)mats.flat=new THREE.MeshStandardMaterial({map:T.flat.d,normalMap:T.flat.n,roughness:.95,color:0xb8b8b8});else mats.flat=new THREE.MeshStandardMaterial({color:0x444444,roughness:.9});
  for(const k in L){const G=L[k];if(!G.i.length||!mats[k])continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(G.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(G.u,2));g.setIndex(G.i);g.computeBoundingSphere();
   const m=new THREE.Mesh(g,mats[k]);m.castShadow=true;m.receiveShadow=true;scene.add(m)}}
 return {add,build}})():null;

await tick('Stadt wird gebaut');
// ================= Stadt =================
const obbs=[];const [fT,fE]=facade();
const facM=[0xe6dcc8,0xd2cfc8,0xc8a58a,0xf0ebe0,0xb9b2a6,0x9c5b45].map(c=>new THREE.MeshStandardMaterial({color:c,map:fT,emissiveMap:fE,emissive:0xffffff,emissiveIntensity:.9,roughness:.85}));
const bGeo=facM.map(()=>[]),roofG=[];
const seg=road.filter(s=>s.town);let spawnS=seg[Math.floor(seg.length*.42)];
for(const row of [0,1,2])for(const side of [-1,1])for(let k=6+row*3;k<seg.length-6;){const s=seg[k],w=11+Math.random()*7,d=10+Math.random()*5,h=(7+Math.random()*13)*(row?.8:1),off=7.6+d/2+row*24,nx=-s.tz*side,nz=s.tx*side,yaw=Math.atan2(s.tx,s.tz);
 const cx=s.x+nx*off,cz=s.z+nz*off;if((side<0||row)&&Math.abs(s.i-spawnS.i)<(row?30:14)){k+=10;continue}if(row){const g2=ground(cx,cz);if(g2.e<d*.75+3){k+=4;continue}}
 if(FBd){const W=Math.max(9,Math.round(w/3)*3),D=Math.max(9,Math.round(d/3)*3),fl=Math.max(2,Math.round(h/3));FBd.add({x:cx,z:cz,yaw,front:side,W,D,floors:fl,y0:Math.max(s.y,ground(cx,cz).h)-.15,kit:'apt',tint:Math.floor(Math.random()*6),roof:'flat'});obbs.push({x:cx,z:cz,hx:D/2+.3,hz:W/2+.3,yaw});k+=Math.ceil((W+1.5)/1.07);continue}
 const g=new THREE.BoxGeometry(d,h+3,w);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const ny=g.attributes.normal.getY(i);if(Math.abs(ny)<.5){const nxl=Math.abs(g.attributes.normal.getX(i));uv.setXY(i,uv.getX(i)*(nxl>.5?w:d)/12,uv.getY(i)*(h+3)/12)}else uv.setXY(i,0,0)}
 g.rotateY(yaw);g.translate(cx,s.y+(h+3)/2-3,cz);bGeo[Math.floor(Math.random()*facM.length)].push(g);
 const r=new THREE.BoxGeometry(d+.4,.4,w+.4);r.rotateY(yaw);r.translate(cx,s.y+h+.2,cz);roofG.push(r);
 obbs.push({x:cx,z:cz,hx:d/2+.3,hz:w/2+.3,yaw});k+=Math.ceil((w+1.5)/1.07)}
{const SP=(()=>{let s=0;for(let i=1;i<NR;i++)s+=Math.hypot(road[i].x-road[i-1].x,road[i].z-road[i-1].z);return s/NR})();
 const house=[0xf2e6d0,0xe8d9c0,0xdfe3e6,0xcfa88a],roofM=new THREE.MeshStandardMaterial({color:0x7a3424,roughness:.8}),indM=new THREE.MeshStandardMaterial({color:0x8d939a,roughness:.55,metalness:.5}),indR=new THREE.MeshStandardMaterial({color:0x5e6268,roughness:.6,metalness:.6});
 const roofs=[],inds=[],indRoof=[],hs=house.map(()=>[]);
 for(const [flag,cfg] of [['vill',{w:[8,11],d:[8,10],h:[4,6.5],gap:5,off:6}],['ind',{w:[24,36],d:[16,24],h:[7,11],gap:8,off:9}]]){const sg=road.filter(s=>s[flag]);
  for(const row of [0,1])for(const side of [-1,1])for(let k=4+row*2;k<sg.length-4;){const s=sg[k],rnd=(a)=>a[0]+Math.random()*(a[1]-a[0]),w=rnd(cfg.w),d=rnd(cfg.d),h=rnd(cfg.h),off=4+cfg.off+d/2+row*(cfg.off*2+18),nx=-s.tz*side,nz=s.tx*side,yaw=Math.atan2(s.tx,s.tz),cx=s.x+nx*off,cz=s.z+nz*off;
   if(row){const g2=ground(cx,cz);if(g2.e<Math.max(w,d)*.6+3){k+=3;continue}}
   if(FBd){const W=Math.max(6,Math.round(w/3)*3),D=Math.max(6,Math.round(d/3)*3);if(flag=='vill')FBd.add({x:cx,z:cz,yaw,front:side,W,D,floors:h>5.5?2:1,y0:Math.max(s.y,ground(cx,cz).h)-.15,kit:'apt',tint:1+Math.floor(Math.random()*5),roof:'gable'});else FBd.add({x:cx,z:cz,yaw,front:side,W,D,floors:Math.max(2,Math.round(h/3.2)),y0:Math.max(s.y,ground(cx,cz).h)-.15,kit:'fab',tint:Math.random()<.65?0:1,roof:'flat'});
    obbs.push({x:cx,z:cz,hx:D/2+.3,hz:W/2+.3,yaw});k+=Math.ceil((W+cfg.gap)/SP);continue}
   const g=new THREE.BoxGeometry(d,h+3,w);g.rotateY(yaw);g.translate(cx,s.y+(h+3)/2-3,cz);
   if(flag=='vill'){hs[Math.floor(Math.random()*hs.length)].push(g);const rf=new THREE.CylinderGeometry(.01,d*.72,2.6,4,1);rf.rotateY(Math.PI/4);rf.scale(1,1,w/d);rf.rotateY(yaw);rf.translate(cx,s.y+h+1.3,cz);roofs.push(rf)}
   else{inds.push(g);const rf=new THREE.BoxGeometry(d+.6,.5,w+.6);rf.rotateY(yaw);rf.translate(cx,s.y+h+.25,cz);indRoof.push(rf)}
   obbs.push({x:cx,z:cz,hx:d/2+.3,hz:w/2+.3,yaw});k+=Math.ceil((w+cfg.gap)/SP)}}
 hs.forEach((a,i)=>{if(!a.length)return;const m=new THREE.Mesh(mergeGeometries(a),new THREE.MeshStandardMaterial({color:house[i],map:fT,emissiveMap:fE,emissive:0xffffff,emissiveIntensity:.7,roughness:.85}));m.castShadow=m.receiveShadow=true;scene.add(m)});
 for(const [a,mt] of [[roofs,roofM],[inds,indM],[indRoof,indR]])if(a.length){const m=new THREE.Mesh(mergeGeometries(a),mt);m.castShadow=m.receiveShadow=true;scene.add(m)}}
bGeo.forEach((a,i)=>{if(!a.length)return;const m=new THREE.Mesh(mergeGeometries(a),facM[i]);m.castShadow=m.receiveShadow=true;scene.add(m)});
if(roofG.length){const m=new THREE.Mesh(mergeGeometries(roofG),new THREE.MeshStandardMaterial({color:0x34302d,roughness:.9}));m.castShadow=true;scene.add(m)}
if(FBd)FBd.build();
// Werkstatt-Gebäude am Spawn
{const s=spawnS,yaw=Math.atan2(s.tx,s.tz),cx=s.x+s.tz*14,cz=s.z-s.tx*14,g=new THREE.Group();g.position.set(cx,s.y,cz);g.rotation.y=yaw;scene.add(g);
 const wm=new THREE.MeshStandardMaterial({color:0x6d7177,roughness:.55,metalness:.45});
 for(const [sx,sy,sz,x,y,z] of [[.3,6,12,6,3,0],[12,6,.3,0,3,6],[12,6,.3,0,3,-6],[12.4,.3,12.4,0,6,0],[.3,1.4,12,-6,5.3,0],[.3,4.6,3.5,-6,2.3,4.25],[.3,4.6,3.5,-6,2.3,-4.25]]){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),wm);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m)}
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(12,12),new THREE.MeshStandardMaterial({color:0x777370,roughness:.8}));fl.rotation.x=-Math.PI/2;fl.position.y=.06;g.add(fl);
 const lt=new THREE.PointLight(0xffe2b8,40,16,2);lt.position.set(0,5,0);g.add(lt);
 const [sc2,sg]=cv(1024,192);sg.fillStyle='#141518';sg.fillRect(0,0,1024,192);sg.fillStyle='#ff6a13';sg.font='italic 700 120px Outfit';sg.fillText('KORVA',40,140);sg.fillStyle='#fff';sg.font='300 80px Outfit';sg.fillText('Werkstatt',480,135);
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(6,1.1),new THREE.MeshStandardMaterial({map:tex(sc2),emissiveMap:tex(sc2),emissive:0xffffff,emissiveIntensity:.6}));sign.position.set(-6.2,5.3,0);sign.rotation.y=-Math.PI/2;g.add(sign)}
// Burgerladen mit Parkplatz – Treffpunkt für Rideouts
const REST=(()=>{let i0=0;for(let i=0;i<NR;i++){if(!road[i].vill&&road[(i+45)%NR].vill){i0=i;break}}const s=road[i0],nx=-s.tz,nz=s.tx;
 const lx=s.x+nx*15,lz=s.z+nz*15,ly=Math.max(ground(lx,lz).h,s.y)+.04,yaw=Math.atan2(s.tx,s.tz),g=new THREE.Group();g.position.set(lx,ly,lz);g.rotation.y=yaw;scene.add(g);
 const add=(geo,mt,p)=>{const o=new THREE.Mesh(geo,mt);o.position.set(...p);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 const lot=add(new THREE.BoxGeometry(20,1.2,26),new THREE.MeshStandardMaterial({map:aT,roughness:.85}),[0,-.6,0]);
 const lineM=new THREE.MeshStandardMaterial({color:0xeeeeee,roughness:.6}),glassL=new THREE.MeshPhysicalMaterial({color:0x0b0f14,roughness:.05,metalness:.2,clearcoat:1});for(let k=-4;k<=4;k++)add(new THREE.BoxGeometry(4.5,.02,.12),lineM,[4,.01,k*2.6]);
 const wall=new THREE.MeshStandardMaterial({color:0xd9d2c4,roughness:.8}),dark=new THREE.MeshStandardMaterial({color:0x2a2420,roughness:.6}),red=new THREE.MeshStandardMaterial({color:0xc8261c,roughness:.5});
 add(new THREE.BoxGeometry(11,6,15),wall,[-11,1.5,0]);add(new THREE.BoxGeometry(11.4,.6,15.4),red,[-11,4.8,0]);add(new THREE.BoxGeometry(.2,2.6,11),glassL,[-5.45,1.6,0]);add(new THREE.BoxGeometry(.3,.25,15),dark,[-5.4,3.05,0]);
 const [c,cg]=cv(1024,256);cg.fillStyle='#c8261c';cg.fillRect(0,0,1024,256);cg.fillStyle='#ffc21a';cg.font='italic 700 150px Outfit,sans-serif';cg.textBaseline='middle';cg.fillText('LANGER',60,120);cg.fillStyle='#fff';cg.font='300 60px Outfit';cg.fillText('Burger',690,190);
 const st_=tex(c);st_.wrapS=st_.wrapT=THREE.ClampToEdgeWrapping;const sg=new THREE.Mesh(new THREE.PlaneGeometry(8,2),new THREE.MeshStandardMaterial({map:st_,emissiveMap:st_,emissive:0xffffff,emissiveIntensity:.9}));sg.position.set(-5.28,4.8,0);sg.rotation.y=Math.PI/2;g.add(sg);
 const pole=add(new THREE.CylinderGeometry(.15,.15,9,10),poleM2(),[8,4.5,-11]);const sign2=new THREE.Mesh(new THREE.PlaneGeometry(4,1),sg.material);sign2.position.set(8,8.4,-11.05);sign2.rotation.y=Math.PI;g.add(sign2);const s3=sign2.clone();s3.position.z=-10.95;s3.rotation.y=0;g.add(s3);
 const lt=new THREE.PointLight(0xffd8a0,30,22,2);lt.position.set(0,6,0);g.add(lt);
 const fx=Math.cos(yaw),fz=-Math.sin(yaw),tx=Math.sin(yaw),tz=Math.cos(yaw);obbs.push({x:lx-fx*11,z:lz-fz*11,hx:5.8,hz:7.8,yaw});
 const spots=[];for(let k=0;k<10;k++){const lxk=3.4+(k%2)*1.3,lzk=(Math.floor(k/2)-2)*2.6;spots.push({x:lx+fx*lxk+tx*lzk,z:lz+fz*lxk+tz*lzk,yaw:yaw+Math.PI/2})}
 return {x:lx,z:lz,y:ly,i:i0,spots}})();
function poleM2(){return new THREE.MeshStandardMaterial({color:0x8f949a,metalness:.7,roughness:.4})}
const nearRest=(x,z)=>Math.hypot(x-REST.x,z-REST.z)<34;
// Laternen + Leitpfosten
{const pole=[],heads=[],posts=[];const hm=new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffcc88,emissiveIntensity:6});
 for(let i=0;i<NR;i+=road[i].area?30:80){const s=road[i],side=i%2?1:-1,nx=-s.tz*side,nz=s.tx*side,x=s.x+nx*(s.town?5:5.2),z=s.z+nz*(s.town?5:5.2);if(s.ind&&side>0)continue;
  const p=new THREE.CylinderGeometry(.07,.1,6.5,8);p.translate(x,s.y+3.25,z);pole.push(p);const a=new THREE.BoxGeometry(.08,.08,1.4);a.rotateY(Math.atan2(nx,nz));a.translate(x-nx*.7,s.y+6.4,z-nz*.7);pole.push(a);
  const h=new THREE.BoxGeometry(.5,.12,.25);h.rotateY(Math.atan2(s.tx,s.tz));h.translate(x-nx*1.3,s.y+6.3,z-nz*1.3);heads.push(h)}
 for(let i=0;i<NR;i+=26){if(road[i].area)continue;for(const side of [-1,1]){const s=road[i],x=s.x-s.tz*side*4.9,z=s.z+s.tx*side*4.9,b=new THREE.BoxGeometry(.1,1,.1);b.translate(x,s.y+.5,z);posts.push(b)}}
 const pm=new THREE.Mesh(mergeGeometries(pole),new THREE.MeshStandardMaterial({color:0x3b3f44,metalness:.7,roughness:.4}));pm.castShadow=true;scene.add(pm);scene.add(new THREE.Mesh(mergeGeometries(heads),hm));
 if(posts.length)scene.add(new THREE.Mesh(mergeGeometries(posts),new THREE.MeshStandardMaterial({color:0xeeeeee,roughness:.6})))}

// ================= Verkehrsschilder =================
function signTex(kind,txt){const [c,g]=cv(256,kind=='ort'||kind=='dir'||kind=='gelb'?140:256),W=c.width,H=c.height;g.clearRect(0,0,W,H);
 if(kind=='speed'){g.fillStyle='#fff';g.beginPath();g.arc(128,128,124,0,7);g.fill();g.lineWidth=30;g.strokeStyle='#d0141b';g.beginPath();g.arc(128,128,106,0,7);g.stroke();g.fillStyle='#111';g.font=`700 ${txt.length>2?88:110}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,136)}
 else if(kind=='ort'){g.fillStyle='#111';g.fillRect(0,0,W,H);g.fillStyle='#f6c400';g.fillRect(8,8,W-16,H-16);g.fillStyle='#111';g.font='700 40px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,W/2,H/2-8);g.font='18px Arial';g.fillText('Kreis Korva',W/2,H/2+32)}
 else if(kind=='ab'){g.fillStyle='#1f4fa8';g.beginPath();g.roundRect(6,6,244,244,22);g.fill();g.strokeStyle='#fff';g.lineWidth=8;g.beginPath();g.roundRect(14,14,228,228,16);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.moveTo(40,200);g.lineTo(95,110);g.lineTo(110,110);g.lineTo(75,200);g.fill();g.beginPath();g.moveTo(216,200);g.lineTo(161,110);g.lineTo(146,110);g.lineTo(181,200);g.fill();g.fillRect(40,70,176,26);g.fillRect(124,120,8,30);g.fillRect(124,165,8,30)}
 else if(kind=='dir'){g.fillStyle='#1f4fa8';g.fillRect(0,0,W,H);g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(6,6,W-12,H-12);g.fillStyle='#fff';g.font='700 34px Arial';g.textBaseline='middle';g.fillText(txt,22,H/2)}
 else if(kind=='gelb'){g.fillStyle='#f6c400';g.fillRect(0,0,W,H);g.strokeStyle='#111';g.lineWidth=6;g.strokeRect(6,6,W-12,H-12);g.fillStyle='#111';g.font='700 40px Arial';g.textBaseline='middle';g.fillText(txt,24,H/2);g.beginPath();g.moveTo(W-50,H/2-24);g.lineTo(W-18,H/2);g.lineTo(W-50,H/2+24);g.fill()}
 else if(kind=='bnr'){g.fillStyle='#f6c400';g.beginPath();g.roundRect(20,60,216,136,16);g.fill();g.strokeStyle='#111';g.lineWidth=7;g.stroke();g.fillStyle='#111';g.font='700 70px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,130)}
 else if(kind=='warn'){g.fillStyle='#fff';g.beginPath();g.moveTo(128,8);g.lineTo(250,232);g.lineTo(6,232);g.closePath();g.fill();g.lineWidth=22;g.strokeStyle='#d0141b';g.lineJoin='round';g.beginPath();g.moveTo(128,30);g.lineTo(230,220);g.lineTo(26,220);g.closePath();g.stroke();g.font='90px sans-serif';g.textAlign='center';g.fillText(txt,128,170)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return [t,W/H]}
const poleM=new THREE.MeshStandardMaterial({color:0x8f949a,metalness:.7,roughness:.4}),backM=new THREE.MeshStandardMaterial({color:0x7d8288,metalness:.5,roughness:.5});
function sign(s,dir,off,kind,txt,size=.75,h=2.1){const tx=s.tx*dir,tz=s.tz*dir,x=s.x-tz*off,z=s.z+tx*off,g=new THREE.Group();g.position.set(x,s.y,z);g.rotation.y=Math.atan2(-tx,-tz);scene.add(g);
 const [t,ar]=signTex(kind,txt),w=size*ar;const p=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,h,8),poleM);p.position.y=h/2;p.castShadow=true;g.add(p);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(w,size),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.45}));f.position.set(0,h+size/2-.05,.03);g.add(f);
 const b=new THREE.Mesh(new THREE.PlaneGeometry(w,size),new THREE.MeshStandardMaterial({map:t,alphaTest:.5,color:0x6d7278,roughness:.6}));b.position.set(0,h+size/2-.05,.02);b.rotation.y=Math.PI;g.add(b)}
{const edges=(flag)=>{const out=[];for(let i=0;i<NR;i++){const a=road[i],b=road[(i+1)%NR];if(!a[flag]&&b[flag])out.push([i+1,1]);if(a[flag]&&!b[flag])out.push([i,-1])}return out};
 for(const [i,d] of edges('town')){const s=road[(i-d*6+NR)%NR];sign(s,d,5.4,'ort','Korvastadt',.9,1.8);sign(road[(i-d*10+NR)%NR],d,5.4,'speed','50')}
 for(const [i,d] of edges('vill')){const s=road[(i-d*6+NR)%NR];sign(s,d,4.9,'ort','Waldheim',.9,1.8);sign(road[(i-d*10+NR)%NR],d,4.9,'speed','50')}
 for(const [i,d] of edges('ind')){sign(road[(i-d*6+NR)%NR],d,4.9,'dir','Industriegebiet',.6,2.2)}
 for(let i=60;i<NR;i+=420)if(!road[i].area){sign(road[i],1,4.9,'speed','100');sign(road[(i+200)%NR],-1,4.9,'speed','100')}
 for(const i of [Math.floor(NR*.33),Math.floor(NR*.71)])if(!road[i].area)sign(road[i],1,4.9,'warn','🦌');
 for(const [i,d] of [[14,1],[NH-15,-1]]){sign(hwy[i],d,8.6,'ab','',1.1,2.4);sign(hwy[i+d*40],d,8.6,'speed','120',.9,2.2);sign(hwy[i+d*12],d,8.6,'dir','A 66  Korva',.7,2.6)}
 for(const [i,d] of [[NH-40,1],[40,-1]])sign(hwy[i],d,8.6,'dir','Ausfahrt Korvastadt',.6,2.6);
 for(const [i,d] of [[60,1],[NL-61,-1]]){sign(land[i],d,4.6,'speed','100',.75,2);sign(land[i+d*25],d,4.6,'gelb',d>0?'Hanau 12':'Korvastadt 4',.55,2.2);sign(land[i+d*45],d,4.6,'bnr','B 43',.45,2)}}

// ================= Blitzer =================
const cams=[];{const box=new THREE.MeshStandardMaterial({color:0x9aa0a6,metalness:.6,roughness:.4}),blk=new THREE.MeshStandardMaterial({color:0x111111,roughness:.3}),yel=new THREE.MeshStandardMaterial({color:0xf2c200,roughness:.5});
 const pick=(f)=>{const a=road.filter(f);return a[Math.floor(a.length*.5)]};
 for(const [s,lim] of [[pick(x=>x.town),30],[pick(x=>x.vill),30],[road[900],70],[road[1900],70],[pick(x=>x.ind),30],[hwy[300],120],[hwy[800],120]]){if(!s)continue;const off=s.hw?9.2:5.6;const nx=s.tz,nz=-s.tx,x=s.x+nx*off,z=s.z+nz*off,g=new THREE.Group();g.position.set(x,s.y,z);g.rotation.y=Math.atan2(s.tx,s.tz);scene.add(g);
  const add=(geo,mt,p)=>{const o=new THREE.Mesh(geo,mt);o.position.set(...p);o.castShadow=true;g.add(o)};add(new THREE.CylinderGeometry(.08,.1,3,10),box,[0,1.5,0]);add(new THREE.BoxGeometry(.55,.7,.5),box,[0,3.2,0]);add(new THREE.BoxGeometry(.56,.12,.51),yel,[0,2.9,0]);
  const lens=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xffffff,emissiveIntensity:0,roughness:.3});for(const zz of [.255,-.255])add(new THREE.BoxGeometry(.3,.3,.02),lens,[0,3.25,zz]);
  const fl=new THREE.PointLight(0xf4f8ff,0,45,2);fl.position.set(0,3.25,0);g.add(fl);cams.push({x,z,s,cd:0,lim,fl,lens,t:0})}}
const flashEl=document.createElement('div');flashEl.style.cssText='position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .5s';document.getElementById('hud').appendChild(flashEl);
let fines=0;
function camCheck(dt){for(const c of cams){c.cd=Math.max(0,c.cd-dt);c.t=Math.max(0,c.t-dt*5);c.fl.intensity=c.t>0?900*c.t:0;c.lens.emissiveIntensity=c.t*30;
 if(c.cd>0)continue;for(const n of npcs){if(n.type!='car')continue;const kmh=n.v*3.6;if(kmh<=c.lim+3||Math.hypot(n.x-c.x,n.z-c.z)>12)continue;
  c.cd=3;c.t=1;const pd=Math.hypot(st.x-c.x,st.z-c.z);
  if(pd<35){flashEl.style.transition='none';flashEl.style.opacity=.3*(1-pd/35);requestAnimationFrame(()=>{flashEl.style.transition='opacity .5s';flashEl.style.opacity=0})}
  if(AC&&pd<90){const s=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*.08,AC.sampleRate),q=b.getChannelData(0);for(let i=0;i<q.length;i++)q[i]=(Math.random()*2-1)*(1-i/q.length);s.buffer=b;const g=AC.createGain();g.gain.value=.3*(1-pd/90);s.connect(g).connect(AC.destination);s.start()}
  if(pd<80)showTrick('📸 Auto geblitzt',`${Math.round(kmh)} km/h bei ${c.lim}`);break}}}

// ================= Autos =================
const glassM=new THREE.MeshPhysicalMaterial({color:0x0b0f14,roughness:.05,metalness:.2,clearcoat:1});
const rubM=new THREE.MeshStandardMaterial({color:0x111111,roughness:.85}),rimM=new THREE.MeshStandardMaterial({color:0xb0b4b9,metalness:1,roughness:.3});
function makeCar(color,police){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color,metalness:.55,roughness:.32,clearcoat:1,clearcoatRoughness:.06});
 const add=(geo,m,p)=>{const o=new THREE.Mesh(geo,m);o.position.set(...p);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 add(new RoundedBoxGeometry(4.5,.72,1.86,4,.2),paint,[0,.74,0]);add(new RoundedBoxGeometry(2.5,.64,1.68,4,.22),glassM,[-.25,1.34,0]);add(new RoundedBoxGeometry(2.25,.08,1.58,2,.03),paint,[-.3,1.66,0]);
 for(const [x,z] of [[1.4,.84],[1.4,-.84],[-1.42,.84],[-1.42,-.84]]){add(new THREE.CylinderGeometry(.34,.34,.24,24),rubM,[x,.34,z]).rotation.x=Math.PI/2;add(new THREE.CylinderGeometry(.22,.22,.25,16),rimM,[x,.34,z]).rotation.x=Math.PI/2}
 const hl=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff2dd,emissiveIntensity:police?4:.5}),tl=new THREE.MeshStandardMaterial({color:0x550000,emissive:0xff1515,emissiveIntensity:1.5});
 for(const z of [.62,-.62]){add(new THREE.BoxGeometry(.06,.14,.38),hl,[2.25,.82,z]);add(new THREE.BoxGeometry(.06,.14,.34),tl,[-2.25,.86,z])}
 if(police){const st=sideTex('POLIZEI','#e9edf0','#1a4fb0');for(const s of [1,-1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(4.3,.5),new THREE.MeshStandardMaterial({map:st,roughness:.4,polygonOffset:true,polygonOffsetFactor:-2}));p.position.set(0,.74,.935*s);if(s<0)p.rotation.y=Math.PI;g.add(p)}
  const b1=new THREE.MeshStandardMaterial({color:0x001133,emissive:0x2266ff,emissiveIntensity:0}),b2=b1.clone();add(new THREE.BoxGeometry(.3,.12,.45),b1,[-.3,1.76,.3]);add(new THREE.BoxGeometry(.3,.12,.45),b2,[-.3,1.76,-.3]);
  const l1=new THREE.PointLight(0x2266ff,0,30,2),l2=l1.clone();l1.position.set(-.3,2,.6);l2.position.set(-.3,2,-.6);g.add(l1,l2);g.userData={b1,b2,l1,l2}}
 return g}

await tick('Wald wird gepflanzt');
// ================= Bäume =================
const trees=[],TG=new Map(),tk=(x,z)=>Math.floor(x/8)*10007+Math.floor(z/8);
const FD={licht:.55,normal:1,dicht:1.6}[TUv('forest','dicht')]||1;const maxT=Math.round(A.QUAL().trees*2.6*(AS?K*K*1.25*FD:1));
const TST=AS?4.6*Math.sqrt(Math.max(1,9000/A.QUAL().trees))*.85:4.6;
for(let x=-(HALF-20);x<HALF-20&&trees.length<maxT;x+=TST)for(let z=-(HALF-20);z<HALF-20&&trees.length<maxT;z+=TST){const jx=x+(hash(x,z)-.5)*TST*.9,jz=z+(hash(z,x)-.5)*TST*.9,fm=forestM(jx,jz);
 const p=(fm>.46?(fm-.46)*4.5:.02)*(AS?Math.min(2.6,TST*TST/21)*FD:1);if(hash(jx*1.3,jz*.7)>p)continue;if(isField(jx,jz)||nearRest(jx,jz))continue;const g=ground(jx,jz);if(g.e<(g.n&&g.n.s.kind=='road'?5:2.5))continue;if(g.n&&g.n.s.area&&g.e<34)continue;if(rampH(jx,jz)>-1e8)continue;
 const t={x:jx,z:jz,y:g.h,s:.75+hash(jx,jz*2)*.7,sp:hash(jz,jx*3)<.72,r:.32};trees.push(t);const k=tk(jx,jz);let b=TG.get(k);if(!b)TG.set(k,b=[]);b.push(t)}
for(let i=20;i<NL-20;i+=9){const s=land[i];if(Math.abs(s.x)<50||i<70||i>NL-70)continue;for(const side of [-1,1])for(const off of [14,24,34]){if(hash(i*3+off,side)<.45)continue;const x=s.x+(hash(i,off)-.5)*4,z=s.z+side*off,g=ground(x,z);if(g.e<5)continue;const t={x,z,y:g.h,s:.55+hash(x,z)*.2,sp:false,r:.25};trees.push(t);const k=tk(x,z);let b=TG.get(k);if(!b)TG.set(k,b=[]);b.push(t)}}
for(let i=0;i<NR;i+=13){const s=road[i];if(s.area)continue;for(const side of [-1,1]){if(hash(i,side)<.25)continue;const x=s.x-s.tz*side*9.5,z=s.z+s.tx*side*9.5,g=ground(x,z);if(g.e<4||rampH(x,z)>-1e8||nearRest(x,z))continue;
 const t={x,z,y:g.h,s:.85+hash(x,z)*.4,sp:false,r:.32};trees.push(t);const k=tk(x,z);let b=TG.get(k);if(!b)TG.set(k,b=[]);b.push(t)}}
if(AS){const sp=[],de=[];for(const t of trees){const yaw=hash(t.x,t.z)*6.283;if(t.sp)sp.push([t.x,t.y,t.z,t.s*13.5,yaw]);else de.push([t.x,t.y,t.z,t.s*(t.r<.3?7:9.5),yaw])}
 impSet(['fir_a','fir_b','fir_s','fir_s2'],sp);impSet(['tree_a','tree_b','tree_d'],de)}
else{const [bT,bN]=bark(),[nT,nN]=needles(),[lT,lN]=leaves();
 const trunkG=new THREE.CylinderGeometry(.16,.28,1,8);trunkG.translate(0,.5,0);
 const cones=[];for(let i=0;i<5;i++){const c=new THREE.ConeGeometry(2.6-i*.45,3.6-i*.3,10,2,true);c.translate(0,3+i*1.9,0);const p=c.attributes.position;for(let j=0;j<p.count;j++){p.setX(j,p.getX(j)*(1+(Math.random()-.5)*.25));p.setZ(j,p.getZ(j)*(1+(Math.random()-.5)*.25))}c.computeVertexNormals();cones.push(c)}
 const crownG=mergeGeometries(cones);const blob=new THREE.IcosahedronGeometry(2.6,2);{const p=blob.attributes.position;for(let j=0;j<p.count;j++){const v=V(p.getX(j),p.getY(j),p.getZ(j)),n=1+(vn(v.x*1.3+5,v.y*1.3+v.z)-.5)*.6;p.setXYZ(j,v.x*n,v.y*n*.85+6.5,v.z*n)}blob.computeVertexNormals()}
 const sp=trees.filter(t=>t.sp),de=trees.filter(t=>!t.sp),o=new THREE.Object3D(),cc=new THREE.Color();
 const mk=(geo,mat,list,sx,sy,tint)=>{const im=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((t,i)=>{o.position.set(t.x,t.y-.2,t.z);o.rotation.set(0,hash(t.x,t.z)*6.28,0);o.scale.set(t.s*sx,t.s*sy,t.s*sx);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(tint){cc.setHSL(tint[0]+hash(t.z,t.x)*.05,tint[1],tint[2]+hash(t.x*2,t.z)*.1);im.setColorAt(i,cc)}});im.castShadow=A.QUAL().tsh;im.receiveShadow=true;scene.add(im);return im};
 const trM=new THREE.MeshStandardMaterial({map:bT,normalMap:bN,roughness:.95});
 mk(trunkG,trM,sp,1,13,null);mk(trunkG,new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:.8,map:bT}),de,.8,8,null);
 // Blatt-Textur (Alpha) und Nadelzweig-Textur
 const leafTex=(()=>{const [c,g]=cv(256);g.clearRect(0,0,256,256);for(let i=0;i<420;i++){const a=Math.random()*Math.PI*2,rr=Math.sqrt(Math.random())*112,x=128+Math.cos(a)*rr,y=128+Math.sin(a)*rr*.9;
   g.fillStyle=`hsl(${85+Math.random()*35},${35+Math.random()*30}%,${16+Math.random()*24}%)`;g.save();g.translate(x,y);g.rotate(Math.random()*6.3);g.beginPath();g.ellipse(0,0,4+Math.random()*4,2.2+Math.random()*2,0,0,7);g.fill();g.restore()}
   for(let i=0;i<14;i++){g.strokeStyle='rgba(60,45,30,.7)';g.lineWidth=1.5;g.beginPath();g.moveTo(128,128);const a=Math.random()*6.3;g.lineTo(128+Math.cos(a)*90,128+Math.sin(a)*90);g.stroke()}const t=tex(c);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t})();
 const branchTex=(()=>{const [c,g]=cv(256);g.clearRect(0,0,256,256);g.strokeStyle='#3a2b1c';g.lineWidth=4;g.beginPath();g.moveTo(128,250);g.lineTo(128,8);g.stroke();
   for(let y=10;y<248;y+=3){const w=(y/250)*110;for(const s of [-1,1]){g.strokeStyle=`hsl(${120+Math.random()*25},${30+Math.random()*20}%,${12+Math.random()*16}%)`;g.lineWidth=2;g.beginPath();g.moveTo(128,y);g.lineTo(128+s*w*(.7+Math.random()*.3),y+8+Math.random()*6);g.stroke()}}
   const t=tex(c);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t})();
 // Laubkrone aus ~44 Blattkarten
 const cards=[];const ctr=V(0,6.4,0);for(let i=0;i<44;i++){const pl=new THREE.PlaneGeometry(2.4,2.4);const d=V(Math.random()-.5,(Math.random()-.5)*.8,Math.random()-.5).normalize().multiplyScalar(1.2+Math.random()*1.4);
  pl.lookAt(d);pl.translate(ctr.x+d.x,ctr.y+d.y,ctr.z+d.z);const nn=pl.attributes.normal;for(let j=0;j<nn.count;j++){const v=d.clone().normalize();v.y+=.35;v.normalize();nn.setXYZ(j,v.x,v.y,v.z)}cards.push(pl)}
 const leafG=mergeGeometries(cards);
 // Fichte aus Etagen herabhängender Zweige
 const tiers=[];for(let k=0;k<9;k++){const h=2.4+k*1.25,len=2.7*(1-k/10)+.4,n=7;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+k*.4,pl=new THREE.PlaneGeometry(len*.9,len);pl.translate(0,len/2,0);pl.rotateX(-Math.PI/2+.35);pl.rotateY(a);pl.translate(0,h,0);
   const nn=pl.attributes.normal;for(let j=0;j<nn.count;j++)nn.setXYZ(j,Math.sin(a)*.4,.85,Math.cos(a)*.4);tiers.push(pl)}}
 const top=new THREE.ConeGeometry(.5,1.6,6,1,true);top.translate(0,13.4,0);const tg2=mergeGeometries([...tiers]);
 mk(tg2,new THREE.MeshStandardMaterial({map:branchTex,alphaTest:.5,side:THREE.DoubleSide,roughness:.9}),sp,1,1.05,[.32,.35,.16]);
 mk(top,new THREE.MeshStandardMaterial({map:nT,roughness:.9,side:THREE.DoubleSide}),sp,1,1.05,[.32,.35,.14]);
 mk(leafG,new THREE.MeshStandardMaterial({map:leafTex,alphaTest:.45,side:THREE.DoubleSide,roughness:.8}),de,1,1,[.22,.45,.32])}
// Büsche, Heuballen
{const bg=new THREE.IcosahedronGeometry(1,1);{const p=bg.attributes.position;for(let j=0;j<p.count;j++){const n=.8+Math.random()*.35;p.setXYZ(j,p.getX(j)*n,Math.max(-.2,p.getY(j))*n*.7,p.getZ(j)*n)}bg.computeVertexNormals()}
 const NB=Math.round(A.QUAL().trees*1.4),pos=[];for(let i=0;i<NB*4&&pos.length<NB;i++){const x=(Math.random()-.5)*(HALF*2-60),z=(Math.random()-.5)*(HALF*2-60),fm=forestM(x,z);
  if(fm<.42&&Math.random()>.12)continue;if(isField(x,z)||nearRest(x,z))continue;const g=ground(x,z);if(g.e<2.5||(g.n&&g.n.s.area&&g.e<20)||rampH(x,z)>-1e8)continue;pos.push([x,g.h,z,.4+Math.random()*1.1])}
 if(AS){const NB2=Math.round(NB*K*K*1.6),bu=[],fe=[],ne=[],js=[];for(let i=0;i<NB2*5&&bu.length<NB2;i++){const x=(Math.random()-.5)*(HALF*2-60),z=(Math.random()-.5)*(HALF*2-60),fm=forestM(x,z);if(fm<.4&&Math.random()>.18)continue;if(isField(x,z)||nearRest(x,z))continue;const g=ground(x,z);if(g.e<2.2||(g.n&&g.n.s.area&&g.e<14)||rampH(x,z)>-1e8)continue;const yaw=Math.random()*6.283;
   bu.push([x,g.h,z,.8+Math.random()*1.4,yaw]);if(fm>.5&&Math.random()<.9)fe.push([x+(Math.random()-.5)*6,ground(x+3,z).h,z+(Math.random()-.5)*6,.45+Math.random()*.5,yaw]);if(Math.random()<.18&&fm>.45)js.push([x+2,g.h,z+2,2+Math.random()*2.5,yaw]);if(g.e<9&&Math.random()<.5)ne.push([x,g.h,z,.6+Math.random()*.7,yaw])}
  for(const f of fe)f[1]=ground(f[0],f[2]).h;impSet(['bush_a','bush_b','bush_c'],bu);impSet(['fern_a'],fe);impSet(['nettle'],ne);impSet(['fir_s','fir_s2'],js)}
 else{const [lT2,lN2]=leaves();const im=new THREE.InstancedMesh(bg,new THREE.MeshStandardMaterial({map:lT2,normalMap:lN2,roughness:.9}),pos.length),o=new THREE.Object3D(),cc=new THREE.Color();
 pos.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.rotation.set(0,Math.random()*6,0);o.scale.set(s*(1+Math.random()*.4),s,s);o.updateMatrix();im.setMatrixAt(i,o.matrix);cc.setHSL(.22+Math.random()*.08,.45,.22+Math.random()*.12);im.setColorAt(i,cc)});im.receiveShadow=true;im.castShadow=A.QUAL().tsh;scene.add(im)}
 const hb=[];for(let i=0;i<9000&&hb.length<Math.round(220*K*K);i++){const x=(Math.random()-.5)*(HALF*2-80),z=(Math.random()-.5)*(HALF*2-80);if(!isField(x,z)||fieldM(x*2.5+9,z*2.5)<=.5)continue;const g=ground(x,z);if(g.e<6)continue;hb.push([x,g.h,z])}
 const o=new THREE.Object3D(),hg=new THREE.CylinderGeometry(.7,.7,1.2,20);hg.rotateZ(Math.PI/2);const hm=new THREE.InstancedMesh(hg,new THREE.MeshStandardMaterial({color:0xc9a95a,roughness:1,map:dT}),hb.length);
 hb.forEach(([x,y,z],i)=>{o.position.set(x,y+.68,z);o.rotation.set(0,Math.random()*6,0);o.scale.setScalar(1);o.updateMatrix();hm.setMatrixAt(i,o.matrix)});hm.castShadow=hm.receiveShadow=true;scene.add(hm);
 for(const [x,,z] of hb){const t={x,z,y:0,s:1,sp:false,r:.65};const k=tk(x,z);let b=TG.get(k);if(!b)TG.set(k,b=[]);b.push(t)}}
// Felsen
{const rg=new THREE.DodecahedronGeometry(1,1);const p=rg.attributes.position;for(let j=0;j<p.count;j++){const n=.75+Math.random()*.4;p.setXYZ(j,p.getX(j)*n,p.getY(j)*n*.6,p.getZ(j)*n)}rg.computeVertexNormals();
 const pos=[];for(let i=0;i<(AS?1400:450);i++){const x=(Math.random()-.5)*(HALF*2-60),z=(Math.random()-.5)*(HALF*2-60),g=ground(x,z);if(g.e<4||(g.n&&g.n.s.area&&g.e<34))continue;pos.push([x,g.h,z,.4+Math.random()*1.4])}
 if(AS){const big=[],small=[],logs=[];for(const p of pos){const fm=forestM(p[0],p[2]);const e=[p[0],p[1],p[2],0,Math.random()*6.283,0];if(fm>.5&&Math.random()<.12){e[3]=1;e[5]=0;logs.push(e)}else if(p[3]>1.2){e[3]=p[3]*1.3;big.push(e)}else{e[3]=.35+p[3]*.6;e[5]=(Math.random()-.5)*.6;small.push(e)}}
  const sp2=(arr,n)=>{const o=Array.from({length:n},()=>[]);arr.forEach((e,i)=>o[i%n].push(e));return o};const [b1,b2]=sp2(big,2),[s1,s2]=sp2(small,2);meshSet('rock_d',b1,true);meshSet('rock_e',b2,true);for(const e of big){const t={x:e[0],z:e[2],y:e[1],s:1,sp:false,r:e[3]*.36};const k=tk(t.x,t.z);let bb=TG.get(k);if(!bb)TG.set(k,bb=[]);bb.push(t)}meshSet('rock_a',s1,true);meshSet('rock_b',s2,true);meshSet('log_a',logs.map(e=>{e[1]=e[1]+.05;return e}),false)}
 else{const im=new THREE.InstancedMesh(rg,new THREE.MeshStandardMaterial({color:0x7b766d,roughness:.9,map:dT}),pos.length),o=new THREE.Object3D();pos.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.rotation.set(Math.random(),Math.random()*6,0);o.scale.setScalar(s);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.castShadow=im.receiveShadow=true;scene.add(im)}}

await tick('Gras wächst');
// ================= Gras (Shader, folgt der Kamera) =================
const GR=A.QUAL().grass<8000?50:70,GN=A.QUAL().grass;
const grassU={uCenter:{value:new THREE.Vector2()},uTime:{value:0},uH:{value:hTex}};
{const base=new THREE.PlaneGeometry(.55,.5);base.translate(0,.25,0);const b2=base.clone();b2.rotateY(Math.PI/2);const b3=base.clone();b3.rotateY(Math.PI/4);const bl=mergeGeometries([base,b2,b3]);
 const n=bl.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);
 const ig=new THREE.InstancedBufferGeometry();ig.index=bl.index;for(const k of ['position','uv','normal'])ig.setAttribute(k,bl.attributes[k]);ig.instanceCount=GN;
 const off=new Float32Array(GN*3);for(let i=0;i<GN;i++){off[i*3]=Math.random()*GR;off[i*3+1]=Math.random()*GR;off[i*3+2]=Math.random()}ig.setAttribute('aOff',new THREE.InstancedBufferAttribute(off,3));
 const gAtlas=AS&&(()=>{const c=document.createElement('canvas');c.width=1024;c.height=256;const g=c.getContext('2d');['grass_c','grass_a','grass_b','flower_a'].forEach((k,i)=>{const a=AS.imp[k];if(!a)return;const im=a.col.image,s=Math.min(256/im.width,256/im.height),w=im.width*s,h=im.height*s;g.save();g.translate(i*256+(256-w)/2,256);g.scale(1,-1);g.drawImage(im,0,0,w,h);g.restore()});
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t})();
 const gm=new THREE.MeshStandardMaterial({map:gAtlas||grassBlade(),alphaTest:gAtlas?.38:.45,side:THREE.DoubleSide,roughness:.9,color:gAtlas?0xf2f6ea:0xd8e0c0});
 gm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,grassU);
  if(gAtlas)sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nfloat gr_=fract(aOff.z*13.7);vMapUv.x=((gr_<.06?3.:floor((gr_-.06)/.94*3.))+vMapUv.x)*.25;');
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aOff;uniform vec2 uCenter;uniform float uTime;uniform sampler2D uH;\nfloat gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
  .replace('#include <begin_vertex>',`vec2 wp=uCenter-${(GR/2).toFixed(1)}+mod(aOff.xy-(uCenter-${(GR/2).toFixed(1)}),${GR.toFixed(1)});vec2 huv=(wp+${HALF.toFixed(1)})/${(HALF*2).toFixed(1)};vec2 hd=texture2D(uH,huv).rg;
   float sc=(.5+aOff.z*.6)*step(aOff.z,smoothstep(.25,1.,hd.y))*(1.-smoothstep(${(GR/2-12).toFixed(1)},${(GR/2).toFixed(1)},distance(wp,uCenter)));float a=aOff.z*40.;
   vec3 transformed=vec3(position.x*cos(a)-position.z*sin(a),position.y,position.x*sin(a)+position.z*cos(a))*sc;
   transformed.x+=sin(uTime*1.7+wp.x*.35+wp.y*.2)*position.y*.18*sc;transformed+=vec3(wp.x,hd.x-.02,wp.y);`)};
 const gmesh=new THREE.Mesh(ig,gm);gmesh.frustumCulled=false;gmesh.receiveShadow=true;scene.add(gmesh)}

await tick('Rampen werden aufgebaut');
// ================= Rampen-Meshes =================
{const woodM=new THREE.MeshStandardMaterial({map:wood(),roughness:.8}),dirtM=new THREE.MeshStandardMaterial({map:drT,normalMap:drN,roughness:.98});
 for(const r of ramps){const s=new THREE.Shape(),N=16;s.moveTo(0,-1.2);for(let i=0;i<=N;i++){const u=r.L*i/N;s.lineTo(u,r.H*Math.pow(u/r.L,1.6))}
  if(r.type=='table'){s.lineTo(r.L+r.top,r.H);for(let i=1;i<=N;i++){const u=r.L+r.top+r.down*i/N;s.lineTo(u,r.H*(1-smooth(i/N)))}s.lineTo(r.L+r.top+r.down,-1.2)}else s.lineTo(r.L,-1.2);
  const g=new THREE.ExtrudeGeometry(s,{depth:r.W,bevelEnabled:false});g.translate(-r.L/2,0,-r.W/2);
  const m=new THREE.Mesh(g,r.type=='kick'?woodM:dirtM);m.position.set(r.x,r.base,r.z);m.rotation.y=r.yaw-Math.PI/2;m.castShadow=m.receiveShadow=true;scene.add(m)}}

// ================= Minimap-Hintergrund =================
const mapC=document.createElement('canvas');mapC.width=mapC.height=HALF*2;{const g=mapC.getContext('2d');g.fillStyle='#3f5a2c';g.fillRect(0,0,HALF*2,HALF*2);
 for(const t of trees){g.fillStyle='rgba(20,40,18,.55)';g.fillRect(t.x+HALF-1.5,t.z+HALF-1.5,3,3)}
 g.lineCap='round';g.strokeStyle='#cfcfcf';g.lineWidth=8;g.beginPath();road.forEach((s,i)=>i?g.lineTo(s.x+HALF,s.z+HALF):g.moveTo(s.x+HALF,s.z+HALF));g.closePath();g.stroke();
 g.strokeStyle='#d6d6d6';g.lineWidth=7;g.beginPath();land.forEach((s,i)=>i?g.lineTo(s.x+HALF,s.z+HALF):g.moveTo(s.x+HALF,s.z+HALF));g.stroke();g.strokeStyle='#e3e3e3';g.lineWidth=13;g.beginPath();hwy.forEach((s,i)=>i?g.lineTo(s.x+HALF,s.z+HALF):g.moveTo(s.x+HALF,s.z+HALF));g.stroke();g.strokeStyle='#1f4fa8';g.lineWidth=3;g.stroke();g.strokeStyle='#a2804f';g.lineWidth=4;g.beginPath();path.forEach((s,i)=>i?g.lineTo(s.x+HALF,s.z+HALF):g.moveTo(s.x+HALF,s.z+HALF));g.stroke();
 g.fillStyle='#776f66';for(const b of obbs){if(b.car)continue;g.save();g.translate(b.x+HALF,b.z+HALF);g.rotate(-b.yaw);g.fillRect(-b.hx,-b.hz,b.hx*2,b.hz*2);g.restore()}}

// ================= Fahrer =================
const veh=new THREE.Group(),tgp=new THREE.Group(),inner=new THREE.Group();veh.rotation.order='YZX';scene.add(veh);veh.add(tgp);tgp.position.y=.6;tgp.add(inner);inner.position.y=-.6;
const rider=new THREE.Group();inner.add(rider);
const skin=new THREE.MeshStandardMaterial({color:0xc9a07f,roughness:.7}),jacket=new THREE.MeshStandardMaterial({color:0x22262c,roughness:.8}),jeans=new THREE.MeshStandardMaterial({color:0x2c3c58,roughness:.9}),helm=new THREE.MeshPhysicalMaterial({color:0x111111,roughness:.2,clearcoat:1}),shoe=new THREE.MeshStandardMaterial({color:0xe8e8e8,roughness:.7});
function limb(a,b,r,m){const A_=V(...a),B=V(...b),L=A_.distanceTo(B),g=new THREE.CapsuleGeometry(r,Math.max(.01,L-2*r),4,10),o=new THREE.Mesh(g,m);o.position.copy(A_).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(V(0,1,0),B.clone().sub(A_).normalize());o.castShadow=true;rider.add(o);return o}
function buildRider(){while(rider.children.length)rider.remove(rider.children[0]);const sc=A.ROOT.scale,H=A.H()*sc.y,hw=(A.HW()-.06)*sc.z/1.05,fy=.24*sc.y-.24;
 if(AS&&AS.rider){try{const parts=poseRider(skClone(AS.rider),{deckY:.215+fy,feet:[[.07,-.06],[-.18,.06]],hands:[[.31*sc.x,H+.015,-hw*1.02],[.31*sc.x,H+.015,hw*1.02]],height:1.76});
  for(const p of parts){const m=new THREE.Mesh(p.geo,p.mat);m.castShadow=true;p.geo.computeBoundingSphere();if(p.head)m.userData.head=1;rider.add(m)}return}catch(e){console.warn('Fahrer',e)}}
 for(const s of [1,-1]){const fx=s>0?.05:-.18,fz=.05*s;limb([fx,.24+fy,fz],[fx+.05,.62,fz*.9],.055,jeans);limb([fx+.05,.62,fz*.9],[-.06,1.0,.1*s],.065,jeans);
  const sh=new THREE.Mesh(new RoundedBoxGeometry(.26,.08,.1,2,.03),shoe);sh.position.set(fx+.04,.255+fy,fz);rider.add(sh);
  limb([.02,1.43,.18*s],[.2,1.22,.24*s],.045,jacket);limb([.2,1.22,.24*s],[.32*sc.x,H+.02,hw*s*1.05],.04,jacket);const hd=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),skin);hd.position.set(.33*sc.x,H+.01,hw*s*1.05);rider.add(hd)}
 limb([-.04,1.0,0],[.02,1.45,0],.17,jacket);const nk=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,.1,10),skin);nk.position.set(.03,1.53,0);rider.add(nk);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.11,20,14),skin);head.position.set(.05,1.66,0);rider.add(head);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.13,20,14,0,Math.PI*2,0,Math.PI*.55),helm);h.position.set(.04,1.68,0);h.rotation.z=-.15;rider.add(h);for(const o of [nk,head,h])o.userData.head=1;rider.traverse(o=>{if(o.isMesh)o.castShadow=true})}

// ================= Polizei =================
const cops=[];function spawnCop(idx){const c=makeCar(0xe9edf0,true);scene.add(c);const s=road[idx%NR];const dir=cops.length%2?-1:1;const cop={g:c,x:s.x-s.tz*dir*1.75,z:s.z+s.tx*dir*1.75,y:s.y,yaw:Math.atan2(s.tx*dir,s.tz*dir),v:12,ri:idx%NR,dir,state:'patrol',lost:0,siren:null,bust:0,ph:Math.random()*2,say:0};cops.push(cop);return cop}
for(let k=0;k<3;k++)spawnCop((spawnS.i+500+k*Math.floor(NR/3))%NR);

// ================= Verkehr =================
const RLEN=(()=>{let s=0;for(let i=0;i<NR;i++){const a=road[i],b=road[(i+1)%NR];s+=Math.hypot(b.x-a.x,b.z-a.z)}return s})(),SPC=RLEN/NR;
const PLEN=(()=>{let s=0;for(let i=1;i<NPth;i++)s+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);return s})(),PSPC=PLEN/(NPth-1);
function along(arr,f,closed){const n=arr.length;if(closed)f=((f%n)+n)%n;else f=clamp(f,0,n-1.001);const i=Math.floor(f),a=arr[i],b=arr[closed?(i+1)%n:i+1],t=f-i;return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t,tx:a.tx,tz:a.tz,dy:a.dy,town:a.town}}
function makeNPCScooter(col){if(NT){const g=npcScooterT(col,null,false);g.rotation.order='YZX';scene.add(g);return g}const g=new THREE.Group(),m=new THREE.MeshPhysicalMaterial({color:col,metalness:.4,roughness:.35,clearcoat:.8}),dk=new THREE.MeshStandardMaterial({color:0x151515,roughness:.6});
 const add=(geo,mt,p,rr)=>{const o=new THREE.Mesh(geo,mt);o.position.set(...p);if(rr)o.rotation.set(...rr);o.castShadow=true;g.add(o);return o};
 add(new RoundedBoxGeometry(.62,.05,.18,2,.02),m,[0,.17,0]);add(new THREE.CylinderGeometry(.02,.02,.95,10),m,[.34,.62,0],[0,0,.04]);add(new THREE.CylinderGeometry(.012,.012,.5,8),dk,[.32,1.08,0],[Math.PI/2,0,0]);
 for(const x of [.42,-.4])add(new THREE.CylinderGeometry(.1,.1,.06,20),rubM,[x,.1,0],[Math.PI/2,0,0]);
 const jc=new THREE.MeshStandardMaterial({color:[0x2a5d3c,0x6b2a2a,0x2a3d6b,0x444444,0xb0702a][Math.floor(Math.random()*5)],roughness:.8});
 const lim=(a,b,rd,mt)=>{const A_=V(...a),B=V(...b),Ln=A_.distanceTo(B),o=new THREE.Mesh(new THREE.CapsuleGeometry(rd,Math.max(.01,Ln-2*rd),3,8),mt);o.position.copy(A_).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(V(0,1,0),B.clone().sub(A_).normalize());o.castShadow=true;g.add(o)};
 for(const s of [1,-1]){lim([s>0?.05:-.15,.2,.05*s],[-.04,.98,.09*s],.06,jeans);lim([.02,1.42,.17*s],[.3,1.08,.2*s],.04,jc)}
 lim([-.04,1.0,0],[.02,1.43,0],.16,jc);const hd=new THREE.Mesh(new THREE.SphereGeometry(.11,14,10),skin);hd.position.set(.04,1.62,0);g.add(hd);
 const hm=new THREE.Mesh(new THREE.SphereGeometry(.125,14,10,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshPhysicalMaterial({color:[0xffffff,0xff6a13,0x111111,0x2266ff][Math.floor(Math.random()*4)],roughness:.25,clearcoat:1}));hm.position.set(.03,1.64,0);g.add(hm);
 g.rotation.order='YZX';scene.add(g);return g}
const npcs=[],carCols=[0xd7d9dc,0x1d2633,0x8a1010,0x2b4f7a,0x3a3a3a,0x5a6b4c,0xc9a24a];
function addNPC(type,f,dir,path){const car=type=='car',g=car?makeCar(carCols[npcs.length%carCols.length],false):makeNPCScooter([0x111111,0xeeeeee,0xff5a06,0x1f5fd6,0x1fa34a][npcs.length%5]);if(car){g.rotation.order='YZX';scene.add(g)}
 npcs.push({type,g,f,dir,path:!!path,lane:car?1.75:3.1,v:0,len:car?4.6:1.1,x:0,z:0,y:0,yaw:0,lyaw:null})}
const TRF={wenig:.5,normal:1,viel:1.8}[TUv('traffic','normal')]||1;{const nc=Math.round(10*TRF),ns=Math.round(5*TRF);for(let k=0;k<nc;k++)addNPC('car',(spawnS.i+170+Math.round(k*3800/nc))%NR,k%2?1:-1);for(let k=0;k<ns;k++)addNPC('scooter',(spawnS.i+95+Math.round(k*3800/ns))%NR,k%2?-1:1)}
addNPC('scooter',60,1,true);addNPC('scooter',700,-1,true);
for(const [f,dir,lane] of [[150,1,5.2],[520,1,1.9],[700,-1,5.2],[330,-1,1.9],[900,-1,5.2],[1250,1,5.2],[1500,-1,1.9],[1100,-1,5.2],[1650,1,1.9],[1380,1,1.9],[620,-1,1.9],[250,1,5.2],[1750,-1,5.2]].slice(0,Math.round(9*TRF))){const g=makeCar(carCols[(npcs.length*3)%carCols.length],false);g.rotation.order='YZX';scene.add(g);npcs.push({type:'car',g,f,dir,hwy:true,lane,v:30,len:4.6,x:0,z:0,y:0,yaw:0,lyaw:null})}
// Raser auf großen Rollern (Wheelies, Sprüche)
function bigScooter(col,acc,sc){const o=new THREE.Group();if(NT){const b=npcScooterT(col,acc,true);o.add(b);o.rotation.order='YZX';scene.add(o);return {o,b,sc}}const b=makeNPCScooter(col);scene.remove(b);b.rotation.set(0,0,0);o.add(b);b.scale.setScalar(sc);
 if(acc){const am=new THREE.MeshStandardMaterial({color:acc,emissive:acc,emissiveIntensity:.25,roughness:.4});for(const s of [1,-1]){const sw=new THREE.Mesh(new THREE.BoxGeometry(.34,.035,.02),am);sw.position.set(.42*1,.13,.06*s);sw.rotation.z=.5;b.add(sw);const sw2=sw.clone();sw2.position.x=-.4;sw2.rotation.z=-.5;b.add(sw2)}}
 o.rotation.order='YZX';scene.add(o);return {o,b,sc}}
const trail=[];function trailRec(){const L=trail.length;if(!L||Math.hypot(st.x-trail[L-1].x,st.z-trail[L-1].z)>.8){trail.push({x:st.x,z:st.z,y:st.y,yaw:st.yaw});if(trail.length>700)trail.shift()}}
function trailAt(back){let d=0;for(let i=trail.length-1;i>0;i--){const a=trail[i],b=trail[i-1],s=Math.hypot(a.x-b.x,a.z-b.z)||1e-3;if(d+s>=back){const t=(back-d)/s;return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:Math.atan2(a.x-b.x,a.z-b.z)}}d+=s}
 const L=trail[0]||{x:st.x,z:st.z,yaw:st.yaw},rem=back-d;return {x:L.x-Math.sin(L.yaw)*rem,z:L.z-Math.cos(L.yaw)*rem,yaw:L.yaw}}
function followMove(n,back,lat,dt,T){const p=trailAt(back),tx=p.x-Math.cos(p.yaw)*lat,tz=p.z+Math.sin(p.yaw)*lat,dx=tx-n.x,dz=tz-n.z,d=Math.hypot(dx,dz);
 if(d>170){const q=trailAt(back+60);n.x=q.x;n.z=q.z;n.v=0;return}
 const psp=Math.hypot(st.vx,st.vz),sp=Math.min(34,psp+d*1.6),step=Math.min(d,sp*dt);if(d>.05){n.x+=dx/d*step;n.z+=dz/d*step}n.v=d>.3?sp:psp;
 const yaw=d>.6?Math.atan2(dx,dz):p.yaw,yr=n.lyaw===null?0:wrapA(yaw-n.lyaw)/Math.max(dt,1e-3);n.yaw=n.lyaw===null?yaw:n.lyaw+wrapA(yaw-n.lyaw)*Math.min(1,dt*6);n.lyaw=n.yaw;
 n.y=surfH(n.x,n.z).h;n.whT-=dt;if(n.whT<0){n.whOn=!n.whOn&&Math.random()<.5;n.whT=n.whOn?2+Math.random()*3:3+Math.random()*6}wheelieVis(n,dt,T,(n.whOn||n.forceW>T)&&n.v>5);
 n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(clamp(-yr*n.v/G,-.45,.45),n.yaw-Math.PI/2,0)}
const rasers=[];for(let k=0;k<3;k++){const w=bigScooter(0x101010,[0xffb000,0x2e8bff,0xff3030][k],1.15);const n={type:'scooter',raser:true,g:w.o,b:w.b,sc:1.15,f:(spawnS.i+300+k*780)%NR,dir:k%2?-1:1,lane:2.7,side:0,v:0,vmax:17+Math.random()*4,len:1.2,x:0,z:0,y:0,yaw:0,lyaw:null,wa:0,whOn:false,whT:Math.random()*3,ph:Math.random()*6,say:0};npcs.push(n);rasers.push(n)}
const haters=[];for(let k=0;k<(TUv('haters','an')=='aus'?0:4);k++){const w=bigScooter([0x101010,0x2a2a2a,0x0d0d0d,0x1b1b1b][k],[0x30ff60,0xff40c0,0xffffff,0xff7a00][k],1.1);const n={type:'scooter',raser:true,hater:true,g:w.o,b:w.b,sc:1.1,f:(spawnS.i+150+k*560)%NR,dir:k%2?1:-1,lane:2.7,side:0,v:0,vmax:15+Math.random()*5,len:1.2,x:0,z:0,y:0,yaw:0,lyaw:null,wa:0,whOn:false,whT:Math.random()*3,ph:Math.random()*6,say:0};npcs.push(n);haters.push(n)}
function wheelieVis(n,dt,T,on){n.wa=lerp(n.wa,on?.36+Math.sin(T*2.6+n.ph)*.05:0,Math.min(1,dt*3));const r=.4*n.sc;n.b.rotation.z=n.wa;n.b.position.set(-r+r*Math.cos(n.wa),r*Math.sin(n.wa),0)}
function raserStep(n,dt,T){
 if(n.follow&&!n.onHwy){followMove(n,4+rasers.filter(o=>o.follow).indexOf(n)*5,-1.6,dt,T);n.say-=dt;if(n.say<=0&&Math.random()<dt/25){speak(n,'buddy',3);n.say=15}return}
 if(n.onHwy){const go=race&&race.n===n&&race.state==='go';let vt=go?race.rv:(race&&race.state==='count'?0:22);n.v+=clamp(vt-n.v,-6*dt,(go?3.2:4)*dt);n.hf=Math.min(NH-3,n.hf+n.v*dt/HSPC);
  const q=along(hwy,n.hf,false);n.x=q.x-q.tz*n.hlane;n.z=q.z+q.tx*n.hlane;n.y=q.y+.045;n.yaw=Math.atan2(q.tx,q.tz);wheelieVis(n,dt,T,go&&race.t<2.4);n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(0,n.yaw-Math.PI/2,Math.atan(q.dy||0));return}
 const q0=along(road,n.f,true);let vt=q0.town?Math.min(n.vmax,13):n.vmax;const fx=Math.sin(n.yaw),fz=Math.cos(n.yaw),dx=st.x-n.x,dz=st.z-n.z,ah=dx*fx+dz*fz,lat=-(dx*fz-dz*fx)-n.lane;
 let want=0;if(ah>-2&&ah<35&&Math.abs(lat-n.side)<2.2)want=lat>n.side?-2.4:2.4;for(const o of npcs){if(o===n||o.raser||o.crew||o.hwy)continue;const ox=o.x-n.x,oz=o.z-n.z,oa=ox*fx+oz*fz,ol=Math.abs(ox*fz-oz*fx);if(oa>0&&oa<20&&ol<2)want=-3.2}
 n.side=lerp(n.side,want,Math.min(1,dt*2.2));n.v+=clamp(vt-n.v,-6*dt,4*dt);n.f=((n.f+n.dir*n.v*dt/SPC)%NR+NR)%NR;
 const q=along(road,n.f,true),tx=q.tx*n.dir,tz=q.tz*n.dir,off=n.lane+n.side;n.x=q.x-tz*off;n.z=q.z+tx*off;n.y=q.y+.04;const yaw=Math.atan2(tx,tz),yr=n.lyaw===null?0:wrapA(yaw-n.lyaw)/Math.max(dt,1e-3);n.lyaw=yaw;n.yaw=yaw;
 n.whT-=dt;if(n.whT<0){n.whOn=!n.whOn;n.whT=n.whOn?3+Math.random()*6:.8+Math.random()*1.5}wheelieVis(n,dt,T,n.whOn&&n.v>6);
 n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(clamp(-yr*n.v/G,-.55,.55),yaw-Math.PI/2,Math.atan((q.dy||0)*n.dir));
 n.say-=dt;const d=Math.hypot(dx,dz);if(d<90&&!n.pre&&n.say<4&&!n.follow){const pk=n.hater||Math.random()<.35?'hater':'raser';if(!n.elv)n.elv=VOX.youth[Math.floor(Math.random()*VOX.youth.length)];n.pre={k:pk,t:line(pk)};ttsBuf(n.pre.t,n.elv)}
 if(d<16&&n.say<=0){const kmh=S.vmax*3.6,strong=kmh>=60||S.pw>=3000,weak=kmh<45&&S.pw<1500,pr=n.pre;n.pre=null;
  if(n.hater||(pr&&pr.k=='hater')){speak(n,'hater',d,true,pr&&pr.k=='hater'?pr.t:null);n.say=9+Math.random()*7;n.whOn=true;n.whT=2.5}
  else if(strong&&TUv('races','an')!='aus'&&!race&&!st.wanted&&!st.busted&&Math.random()<.6){speak(n,'challenge',d);askRace(n);n.say=40}else{speak(n,weak?'raser':'respect',d,false,weak&&pr?pr.t:null);n.say=10+Math.random()*8}}}
// ---- Autobahn-Rennen ----
let race=null,prompt=null;const RS=120,RF=920;
const rpEl=document.createElement('div');rpEl.style.cssText='position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:rgba(10,12,15,.88);border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:16px 20px;text-align:center;font:500 18px Outfit;display:none;pointer-events:auto;min-width:280px';
rpEl.innerHTML='<div style="font-size:22px;margin-bottom:4px">🏁 Rennen auf der A 66?</div><div style="font:14px Inter;color:#aab;margin-bottom:12px">Ein Raser fordert dich heraus – Start bis Ziel, ca. 1 km. (J / N)</div><button class="btn on" id="rYes">Ja, Rennen!</button> <button class="btn" id="rNo">Nein</button>';document.getElementById('hud').appendChild(rpEl);
function askRace(n){prompt=n;rpEl.style.display='block';clearTimeout(askRace.h);askRace.h=setTimeout(()=>{prompt=null;rpEl.style.display='none'},9000)}
function startRace(){const n=prompt;if(!n)return;rpEl.style.display='none';prompt=null;const q=hwy[RS],yaw=Math.atan2(q.tx,q.tz);
 st.x=q.x-q.tz*5.2;st.z=q.z+q.tx*5.2;st.y=surfH(st.x,st.z).h;st.yaw=yaw;st.vx=st.vz=st.vy=0;st.grounded=true;st.steer=0;st.kSt=0;st.wheelie=0;camInit=false;
 n.onHwy=true;n.hf=RS;n.hlane=1.9;n.v=0;race={n,state:'count',t:3.99,rv:clamp(S.vmax*(.95+Math.random()*.1),14,40),shown:4};speak(n,'raceStart',4)}
document.getElementById('rYes').onclick=startRace;document.getElementById('rNo').onclick=()=>{rpEl.style.display='none';if(prompt)speak(prompt,'raceNo',8);prompt=null};
addEventListener('keydown',e=>{if(A.mode!='ride'||!prompt)return;if(e.code=='KeyJ')startRace();if(e.code=='KeyN')document.getElementById('rNo').click()});
function raceUpdate(dt){if(!race)return;const q=hwy[RS];
 if(race.state=='count'){race.t-=dt;st.x=q.x-q.tz*5.2;st.z=q.z+q.tx*5.2;st.vx=st.vz=0;const s=Math.ceil(race.t);if(s!==race.shown&&s>0){race.shown=s;showTrick(String(s),'Halt dich bereit …');if(AC){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=660;g.gain.value=.15;o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+.15)}}
  if(race.t<=0){race.state='go';race.t=0;showTrick('GO!','Vollgas!');if(AC){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=1320;g.gain.value=.18;o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+.4)}}return}
 if(race.state=='go'){race.t+=dt;const f=hwy[RF],pIn=(st.x-f.x)*f.tx+(st.z-f.z)*f.tz>0,rIn=race.n.hf>=RF;
  if(pIn||rIn){race.state='done';race.end=5;const win=pIn&&(!rIn||true)&&!(rIn&&!pIn);if(pIn&&!rIn){st.score+=2500;showTrick('🏆 Gewonnen!',`+2500 · ${race.t.toFixed(1)} s`);speak(race.n,'raceLost',10)}else{showTrick('Verloren …','Der Raser war schneller');speak(race.n,'raceWon',10)}}
  const nn=near(st.x,st.z);if(!nn||!nn.s.hw){race.off=(race.off||0)+dt;if(race.off>3){showTrick('Rennen abgebrochen','Du hast die Autobahn verlassen');race.state='done';race.end=.1}}else race.off=0;return}
 if(race.state=='done'){race.end-=dt;if(race.end<=0){const n=race.n;n.onHwy=false;n.f=Math.floor(Math.random()*NR);n.v=0;race=null}}}
// Start/Ziel-Brücken
{const [c,g]=cv(512,64);for(let x=0;x<512;x+=32)for(let y=0;y<64;y+=32){g.fillStyle=((x+y)/32)%2?'#111':'#fff';g.fillRect(x,y,32,32)}const ct=tex(c);
 for(const [i,t] of [[RS,'START'],[RF,'ZIEL']]){const s=hwy[i],gg=new THREE.Group();gg.position.set(s.x,s.y,s.z);gg.rotation.y=Math.atan2(s.tx,s.tz)-Math.PI/2;scene.add(gg);
  for(const z of [-8.6,8.6]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,6.2,10),poleM);p.position.set(0,3.1,z);p.castShadow=true;gg.add(p)}
  const b=new THREE.Mesh(new THREE.BoxGeometry(.4,.9,17.6),new THREE.MeshStandardMaterial({map:ct,roughness:.5}));b.position.y=6;b.castShadow=true;gg.add(b);
  const [c2,g2]=cv(512,128);g2.fillStyle='#ff6a13';g2.fillRect(0,0,512,128);g2.fillStyle='#fff';g2.font='700 90px Outfit';g2.textAlign='center';g2.textBaseline='middle';g2.fillText(t,256,68);
  for(const sgn of [1,-1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(4,1),new THREE.MeshStandardMaterial({map:tex(c2),emissiveMap:tex(c2),emissive:0xffffff,emissiveIntensity:.5}));m.position.set(.21*sgn,6,0);m.rotation.y=sgn*Math.PI/2;gg.add(m)}}}
// Rideout: 8 Roller fahren zusammen, Burger-Pause beim LANGER
const crew={f:(REST.i+NR-260)%NR,dir:1,v:0,state:'ride',t:0,blend:0,say:0,m:[]};
for(let k=0;k<8;k++){const cols=[[0x111111,0xff6a13],[0xeeeeee,0x2e8bff],[0x1f5fd6,0xffffff],[0x111111,0x3ddc84],[0xc91414,0x111111],[0x2a2c30,0xffb000],[0x111111,0xff3d9a],[0x3a3d42,0xff6a13]][k];const w=bigScooter(cols[0],cols[1],k%3?1:1.12);
 const n={type:'scooter',crew:true,k,g:w.o,b:w.b,sc:k%3?1:1.12,v:0,len:1.1,x:0,z:0,y:0,yaw:0,lyaw:null,wa:0,ph:Math.random()*6,whOn:false,whT:2+Math.random()*6};npcs.push(n);crew.m.push(n)}
function crewStep(dt,T){const c=crew;const pd0=Math.hypot(st.x-c.m[0].x,st.z-c.m[0].z),psp=Math.hypot(st.vx,st.vz);
 if(c.state!=='flee'&&RC.police){if(pd0<35&&psp>4&&c.state=='ride')c.with=(c.with||0)+dt;else c.with=Math.max(0,(c.with||0)-dt*.5);
  const copNear=cops.some(k=>k.state=='chase'&&Math.hypot(k.x-c.m[0].x,k.z-c.m[0].z)<90);
  if(copNear||(c.with>15&&Math.random()<dt/18)){if(!copNear){let best=null,bd=1e9;for(const k of cops){const dd=Math.hypot(k.x-c.m[0].x,k.z-c.m[0].z);if(dd<bd){bd=dd;best=k}}if(best){const q=along(road,c.f-c.dir*140/SPC,true);best.x=q.x-q.tz*1.75;best.z=q.z+q.tx*1.75;best.yaw=Math.atan2(q.tx,q.tz);best.v=18;best.state='chase';best.say=0;st.wanted=Math.max(st.wanted,1)}}
   c.state='flee';c.t=35;c.with=0;if(pd0<150)showTrick('🚨 Polizei!','Der ganze Rideout haut ab!');speak(c.m[Math.floor(Math.random()*8)],'flee',pd0)}}
 if(c.state=='flee'){c.follow=false;c.t-=dt;const still=cops.some(k=>k.state=='chase');if(c.t<=0||(!still&&c.t<25)){c.state='ride';if(pd0<150)showTrick('Rideout entkommen','Die Gang fährt weiter')}}
 if(c.follow&&c.state!=='flee'){c.m.forEach((n,k)=>followMove(n,(c.followBase||9)+Math.floor(k/2)*4.6,(k%2?1.3:-.3),dt,T));c.say-=dt;if(c.say<=0&&Math.random()<dt/20){speak(c.m[Math.floor(Math.random()*8)],'joined',4);c.say=14}return}
 if(pd0<45&&c.state=='ride'){c.f=c.f}
 const base=Math.max(11,Math.min(34,S.vmax*1.12));let vt=c.state=='ride'?base:c.state=='flee'?Math.max(19,Math.min(38,S.vmax*1.2)):0;const lead=along(road,c.f,true);if((lead.town||lead.vill)&&c.state=='ride')vt=Math.max(8,base*.75);if(c.state=='ride'&&pd0<45)vt=clamp(psp+1,6,base);
 const pd=Math.hypot(st.x-c.m[0].x,st.z-c.m[0].z);
 if(c.state=='ride'){const di=((REST.i-c.f)*c.dir%NR+NR)%NR;if(di<4&&c.v>1){c.state='stop';c.t=26;showTrick2('Rideout-Pause beim LANGER 🍔')}}
 else if(c.state=='stop'){c.t-=dt;if(c.t<=0){c.state='ride';c.f=(REST.i+c.dir*8+NR)%NR}}
 c.blend=lerp(c.blend,c.state=='stop'?1:0,Math.min(1,dt*.8));c.v+=clamp(vt-c.v,-5*dt,2*dt);if(c.state!=='stop')c.f=((c.f+c.dir*c.v*dt/SPC)%NR+NR)%NR;
 for(const n of c.m){const fl=c.state=='flee',back=Math.floor(n.k/2)*(fl?6.5:4.2)+2+(fl?Math.sin(T*.7+n.k)*3:0),lane=(fl?1.2+((n.k*7)%5)*.7:2.2+(n.k%2)*1.5),q=along(road,c.f-c.dir*back/SPC,true),tx=q.tx*c.dir,tz=q.tz*c.dir;
  const rx=q.x-tz*lane,rz=q.z+tx*lane,sp=REST.spots[n.k%REST.spots.length],b=c.blend;n.x=lerp(rx,sp.x,b);n.z=lerp(rz,sp.z,b);n.y=lerp(q.y+.04,REST.y+.02,b);
  const yaw=b>.5?sp.yaw:Math.atan2(tx,tz),yr=n.lyaw===null?0:wrapA(yaw-n.lyaw)/Math.max(dt,1e-3);n.lyaw=yaw;n.yaw=yaw;n.v=c.v*(1-b);
  n.whT-=dt;if(n.whT<0){n.whOn=!n.whOn&&Math.random()<.5;n.whT=n.whOn?2+Math.random()*3:3+Math.random()*6}wheelieVis(n,dt,T,n.whOn&&c.v>6&&b<.1&&c.state!=='flee');
  n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(clamp(-yr*n.v/G,-.45,.45),yaw-Math.PI/2,0)}
 c.say-=dt;if(pd<18&&c.say<=0){speak(c.m[Math.floor(Math.random()*8)],c.state=='stop'?'pause':c.state=='flee'?'flee':'crew',pd);c.say=12+Math.random()*8}}
function showTrick2(t){if(Math.hypot(st.x-crew.m[0].x,st.z-crew.m[0].z)<120)showTrick(t,'Die Gang macht Pause – fahr hin!')}
const HSPC=(()=>{let s=0;for(let i=1;i<NH;i++)s+=Math.hypot(hwy[i].x-hwy[i-1].x,hwy[i].z-hwy[i-1].z);return s/(NH-1)})();
// ---- Hupe & Stimmen ----
const SAY={
 car:{a:['Ey!','Hallo?!','Junge!','Mann ey!','Na super.','Ach komm!','Oh Mann!','Echt jetzt?'],
  b:['Kackjugend!','Runter von der Straße!','Mach mal Platz, du Held!','Ihr mit euren Rollern immer!','Hast du überhaupt einen Führerschein?','Fahr auf den Radweg!','Diese Jugend heutzutage!','Ich hab es eilig!','Bist du lebensmüde?','Jeden Tag dasselbe mit euch!','Beweg dich mal!','Das ist eine Straße, kein Spielplatz!','Steh hier nicht rum!','Was soll das denn?','Hupe nicht gehört, oder was?','Geh nach Hause zu Mama!'],
  c:['','','Unglaublich.','Meine Güte.','Ich ruf gleich die Polizei!','Echt nicht zu fassen.','Typisch.','Tschüss!','Wahnsinn.']},
 crash:{a:['Spinnst du?!','Bist du bekloppt?!','Hey!','Aua, mein Lack!','Was zum …?!'],b:['Pass doch auf!','Das bezahlst du!','Ich hab alles auf der Dashcam!','Hast du Tomaten auf den Augen?','Mein schönes Auto!'],c:['','Kackjugend!','Unfassbar.','Ich ruf die Polizei!']},
 cop:{a:['Hier spricht die Polizei!','Achtung, Polizei!','Polizei!'],b:['Halten Sie sofort an!','Fahren Sie rechts ran!','Stellen Sie den Roller sofort ab!','Bleiben Sie stehen!','Halten Sie am rechten Fahrbahnrand!','Das ist die letzte Aufforderung!','Folgen Sie unseren Anweisungen!'],c:['','Sofort!','Wir sind direkt hinter Ihnen.','Steigen Sie ab!']},
 raser:{a:['Easy Gap!','Brrr!','Digga!','Bruder!','Yo!','Sheesh!'],b:['Meiner ist cleaner als deiner!','Gönn dir mal einen Dualtron!','Stock-Roller? Haha!','Flash den mal richtig!','Achtzig Sachen, easy!','Wheelie-Kontrolle, Bruder!','Was ist das für ein Spielzeug?','Komm, Rennen bis zur Ampel!','Mein Controller hat mehr Ampere als dein ganzer Roller!','Hast du überhaupt Federung?'],c:['','Easy Gap.','Ciao!','Hinterher, wenn du kannst!','Sheesh.']},
 hater:{a:['Ey du Hurensohn!','Digga, du Bastard!','Ey Wichser!','Alter, du Missratener!','Ey du Sohn einer Hure!','Ehrenloser!','Fick dich, Bruder!','Ey, Kind von Niemand!'],
  b:['Deine Mutter fährt besser Roller als du!','Dein Vater ist Zigaretten holen gegangen, als er deinen Roller gesehen hat!','Deine Mutter hat dir den Roller vom Flohmarkt geholt, oder was?','Sag deiner Mutter, sie soll dich abholen!','Deine ganze Familie ist ehrenlos, genau wie dein Setup!','Bei euch zu Hause reicht das Geld nicht mal für einen Akku, oder?','Deine Mutter schämt sich für dich, Bruder!','Dein Vater wollte nen Sohn mit Dualtron, nicht so einen!','Verpiss dich, du Bastard, das ist meine Straße!','Fick dich und deinen Schrotthaufen!','Du kleiner Hurensohn, mach Platz!','Deine Oma hat mehr Watt im Rollator!','Dich hat deine Familie doch auch nur adoptiert, weil keiner dich wollte!','Ich schwör, deine Mutter hat dir das Fahren beigebracht, deswegen fährst du so!','Halt die Fresse, du Wichser, und fahr!','Geh heulen zu deiner Mama, du Bastard!'],
  c:['','Hurensohn.','Fick dich.','Bastard.','Ehrenlos, deine ganze Familie.','Grüß deine Mutter!','Wichser.','Hahaha!','Verpiss dich.']},
 hater2:{a:['Ey du Lappen!','Digga, was?!','Alter!','Ey Opfer!','Junge, guck dich an!','Ey du Kek!','Ey du Penner!'],
  b:['Was fährst du da für einen Müll?','Dein Roller ist so lost, Bruder!','Geh heim, du Lappen!','Verpiss dich von meiner Straße!','Dein Setup ist komplett cringe!','Mit dem Schrotthaufen traust du dich raus?','Du fährst wie meine Oma, du Opfer!','Dein Roller hat weniger Watt als mein Föhn!','Schämst du dich nicht, du Clown?','Kauf dir erstmal richtige Reifen, du Penner!'],
  c:['','Lauch.','Cringe.','Opfer.','Komplett lost.','Bye, du Kek!','Ehrenlos.','Hahaha!']},
 carSoft:{a:['Hey!','Na hallo?','Oh Mann!','Ach komm!'],b:['Pass doch auf!','Fahr mal zur Seite!','Ich hab es eilig!','Mach mal Platz!','Fahr bitte auf den Radweg!'],c:['','Danke.','Tschüss!','Meine Güte.']},
 crashSoft:{a:['Hey!','Vorsicht!','Was zum …?!'],b:['Pass doch auf!','Hast du mich nicht gesehen?','Mein Auto!'],c:['','Unglaublich.','Meine Güte.']},
 respect:{a:['Yo!','Nice!','Bruder!','Ey!'],b:['Nicer Roller!','Gar nicht schlecht!','Der ist sauber gemacht!','Was hast du da drin, VESC?','Gutes Setup!'],c:['','Respekt.','Weiter so.']},
 challenge:{a:['Ey, krasser Roller!','Sheesh, was ist das für ein Teil?','Bruder, der sieht stark aus!'],b:['Rennen auf der Autobahn?','Lust auf ein Rennen?','Zeig mal, was der kann!'],c:['','Bis zum Ziel!','Ich warte nicht lang!']},
 raceStart:{a:['Okay!','Los gehts!','Bruder!'],b:['Auf drei!','Mal sehen, was du hast!','Kein Mitleid!'],c:['','Easy Gap incoming.']},
 raceWon:{a:['Haha!','Easy Gap!','Sheesh!'],b:['Ich war schneller!','Nächstes Mal vielleicht!','Mehr Ampere, Bruder!'],c:['','Easy.']},
 raceLost:{a:['Was?!','Respekt!','Alter!'],b:['Du bist echt schnell!','Okay, du hast gewonnen!','Was hast du da verbaut?!'],c:['','Revanche!','Krass.']},
 raceNo:{a:['Schade!','Okay!','Feigling!'],b:['Dann halt nicht!','Ein anderes Mal!'],c:['','Easy Gap.']},
 flee:{a:['Polizei!','Achtung!','Ey!','Die Bullen!'],b:['Alle abhauen!','Gas geben, Leute!','Weg hier, schnell!','Verteilt euch!','Nicht anhalten!'],c:['','Los, los, los!','Ab in den Wald!']},
 joined:{a:['Yo!','Rideout!','Bruder!','Sheesh!'],b:['Wir sind hinter dir!','Gang komplett!','Du führst, wir folgen!','Was für eine Runde!','Wheelies hoch, Leute!'],c:['','Easy.','Let\'s go!']},
 buddy:{a:['Yo!','Bruder!','Hey!'],b:['Schöne Strecke hier!','Lass mal Autobahn fahren!','Dein Roller zieht gut!','Ich bleib bei dir!'],c:['','Easy.']},
 crew:{a:['Ey!','Yo!','Bruder!','Digga!'],b:['Fahr mit beim Rideout!','Ab zum LANGER, Burger holen!','Rideout-Gang, los gehts!','Hinten anstellen!','Acht Roller, eine Gang!','Komm, wir fahren zusammen!'],c:['','Easy.','Let\'s go!','Wheelie hoch!']},
 pause:{a:['Mhm!','Bruder!','Ey!'],b:['Erstmal Burger!','Der kleine Langer ist der beste!','Gleich gehts weiter!','Akku laden, Bauch voll!','Pommes für alle!'],c:['','Dann Rideout weiter.','Easy.']},
 scoot:{a:['Ey!','Bro!','Digga!','Alter!'],b:['Pass auf, wo du fährst!','Rechts fahren!','Fast hätt’s gekracht!','Chill mal!','Nicht so dicht!'],c:['','Mann.','Ey ey ey.']}};
const said=[];function line(k){const S_=SAY[k];let t,i=0;do{t=[S_.a,S_.b,S_.c].map(x=>x[Math.floor(Math.random()*x.length)]).join(' ').trim()}while(said.includes(t)&&++i<30);said.push(t);if(said.length>40)said.shift();return t}
let voices=[];const loadV=()=>{try{voices=speechSynthesis.getVoices().filter(v=>/^de/i.test(v.lang))}catch(e){}};loadV();try{speechSynthesis.onvoiceschanged=loadV}catch(e){}
const bub=document.createElement('div');bub.style.cssText='position:absolute;left:50%;top:32%;transform:translateX(-50%);font:600 20px Outfit;background:rgba(10,12,15,.75);padding:8px 14px;border-radius:12px;opacity:0;transition:opacity .3s;max-width:80vw;text-align:center';document.getElementById('hud').appendChild(bub);
// ---- Echte Stimmen (ElevenLabs, nur in der Desktop-App; Sprüche werden gespeichert = nur einmal Credits) ----
const VOX={car:['vPFocGjG5CEBbSByU2UY','re2r5d74PqDzicySNW0I','VJ6RlQD1le620taxztQk'],scoot:['UFMIjG2r9JyefPpfkQoL','Jpm0FNvrnzdW3k4rnWVH'],youth:['GpMEuRGYD0oLjmn4ptQZ','VJ6RlQD1le620taxztQk','YSsw6Xh8H4vnTOiBI2n5','UFMIjG2r9JyefPpfkQoL'],cop:['re2r5d74PqDzicySNW0I']};
const ttsMem=new Map();let idb=null,ttsFail=0;try{const rq=indexedDB.open('s5tts',1);rq.onupgradeneeded=()=>rq.result.createObjectStore('a');rq.onsuccess=()=>idb=rq.result}catch(e){}
const idbGet=k=>new Promise(res=>{if(!idb)return res(null);try{const q=idb.transaction('a').objectStore('a').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)}catch(e){res(null)}});
const idbPut=(k,v)=>{try{if(idb)idb.transaction('a','readwrite').objectStore('a').put(v,k)}catch(e){}};
let vBusy=false,vQueue=null,vT=0;function vDone(){vBusy=false;clearTimeout(vT);if(vQueue){const q=vQueue;vQueue=null;q()}}
const TTSV='v2|';async function ttsBuf(text,voice){const key=A.elKey();if(!key||A.cfg.tune.voice==='system'||ttsFail>3||!AC)return null;const k=TTSV+voice+'|'+text;let buf=ttsMem.get(k);if(buf)return buf;
 if(ttsLoad.has(k))return ttsLoad.get(k);const p=(async()=>{try{let ab=await idbGet(k);if(!ab){const r=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+voice+'?output_format=mp3_44100_64&optimize_streaming_latency=3',{method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({text,model_id:'eleven_flash_v2_5',voice_settings:{stability:.3,similarity_boost:.8,style:.5,speed:1.2}})});
    if(!r.ok){ttsFail++;if(r.status==401)A.toast('ElevenLabs: API-Key ungültig – nutze Windows-Stimme.',1);else if(r.status==402||r.status==429)A.toast('ElevenLabs: keine Credits mehr / zu viele Anfragen.',1);return null}ab=await r.arrayBuffer();idbPut(k,ab.slice(0))}
   const bf=await AC.decodeAudioData(ab.slice(0));ttsMem.set(k,bf);return bf}catch(e){ttsFail++;return null}finally{ttsLoad.delete(k)}})();ttsLoad.set(k,p);return p}
const ttsLoad=new Map();let curV=null;
// Stimme hängt am Sprecher: wird leiser, je weiter er weg ist, und verstummt, wenn er weggefahren ist
function vDist(n){return Math.hypot(n.x-st.x,n.z-st.z)}
function vGain(n,vol0){if(!n||n.phone)return vol0;const d=vDist(n);return vol0*clamp(1-(d-10)/30,0,1)}
function voiceTick(){if(!curV)return;const {n,g,sys,vol0}=curV;if(!n||n.phone||n.isCop)return;const d=vDist(n);
 if(sys){if(d>38){try{speechSynthesis.cancel()}catch(e){}curV=null;bub.style.opacity=0;vDone()}return}
 if(d>42){try{curV.s.stop()}catch(e){}curV=null;bub.style.opacity=0;return}g.gain.setTargetAtTime(vGain(n,vol0),AC.currentTime,.08)}
async function ttsPlay(text,voice,vol,cop,n){const buf=await ttsBuf(text,voice);if(!buf)return false;
 try{if(n&&!n.phone&&!cop&&vDist(n)>40){bub.style.opacity=0;vDone();return true}
  const s=AC.createBufferSource();s.buffer=buf;s.playbackRate.value=1.06;const g=AC.createGain();g.gain.value=cop?vol:vGain(n,vol);
  if(cop){const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.9;const ws=AC.createWaveShaper(),cu=new Float32Array(256);for(let i=0;i<256;i++)cu[i]=Math.tanh((i/127.5-1)*3);ws.curve=cu;s.connect(bp).connect(ws).connect(g)}else s.connect(g);
  g.connect(AC.destination);curV={n:cop?null:n,g,s,vol0:vol};s.onended=()=>{if(curV&&curV.s===s)curV=null;vDone()};s.start();return true}catch(e){ttsFail++;return false}}
const INS={car:{harmlos:'carSoft'},crash:{harmlos:'crashSoft'},hater:{harmlos:'raser',derb:'hater2'},raser:{},scoot:{}};
function insKind(kind){const lv=TUv('ins','bodenlos');if(!INS[kind])return kind;if(lv=='aus')return null;return INS[kind][lv]||kind}
function speak(n,kind,dist,force,pre){const k2=insKind(kind);if(!k2)return;if(k2!==kind){kind=k2;pre=null}if(vBusy){if(force||kind=='cop'||kind=='flee'){vQueue=()=>{if(kind=='cop'||vDist(n)<30)speak(n,kind,vDist(n),true,pre)}}return}vBusy=true;clearTimeout(vT);vT=setTimeout(vDone,7000);const t=pre||line(kind);n.isCop=kind=='cop';bub.textContent='„'+t+'“';bub.style.opacity=1;clearTimeout(bub.h);bub.h=setTimeout(()=>bub.style.opacity=0,2600);
 const grp=kind=='cop'?'cop':kind=='car'||kind=='crash'?'car':kind=='scoot'?'scoot':'youth';if(!n.elv)n.elv=VOX[grp][Math.floor(Math.random()*VOX[grp].length)];
 const vol=clamp(1.4-dist/30,.25,1.1)*TUv('vvol',1);ttsPlay(t,n.elv,vol,kind=='cop',n).then(ok=>{if(!ok)sysSpeak(n,t,dist)})}
function sayText(n,t,vol){const go=()=>{vBusy=true;clearTimeout(vT);vT=setTimeout(vDone,7000);if(!n.elv)n.elv=VOX.youth[Math.floor(Math.random()*VOX.youth.length)];ttsPlay(t,n.elv,vol,false,{phone:true}).then(ok=>{if(!ok)sysSpeak({phone:true},t,5)})};if(vBusy)vQueue=go;else go()}
function sysSpeak(n,t,dist){
 try{if(!window.speechSynthesis){vDone();return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';if(voices.length){n.voice=n.voice||voices[Math.floor(Math.random()*voices.length)];u.voice=n.voice}
  n.pitch=n.pitch||(.75+Math.random()*.5);u.pitch=n.pitch;u.rate=1.3+Math.random()*.15;curV={n:n.isCop?null:n,sys:true};u.volume=clamp(1.4-dist/25,.25,1)*TUv('vvol',1);u.onend=vDone;u.onerror=vDone;speechSynthesis.speak(u)}catch(e){vDone()}}
function honk(n,dist){if(!AC)return;const t=AC.currentTime,g=AC.createGain(),lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;const vol=clamp(.35-dist/120,.04,.35),len=.25+Math.random()*.35;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.setValueAtTime(vol,t+len);g.gain.linearRampToValueAtTime(0,t+len+.05);
 for(const f of n.type=='car'?[405,510]:[1900]){const o=AC.createOscillator();o.type=n.type=='car'?'square':'sine';o.frequency.value=f*(n.hz||1);o.connect(lp);o.start(t);o.stop(t+len+.1)}lp.connect(g).connect(AC.destination)}
function npcUpdate(dt){const T=performance.now()/1000;voiceTick();crewStep(dt,T);for(const n of npcs){
  if(n.crew)continue;if(n.raser){raserStep(n,dt,T);continue}
  if(n.hwy){if(race&&race.state!=='done'){n.g.visible=false;n.x=n.z=1e6;continue}if(!n.g.visible){n.g.visible=true;n.f=Math.random()*(NH-10)+5}if(n.rf===undefined)n.rf=Math.random()<.35?1.3:1;let vt=(n.lane<3?36:30)*n.rf;const sy=Math.sin(n.yaw),cy=Math.cos(n.yaw),dx=st.x-n.x,dz=st.z-n.z,ah=dx*sy+dz*cy,lat=Math.abs(dx*cy-dz*sy);
   if(ah>0&&ah<70&&lat<1.9){vt=Math.min(vt,Math.max(0,(ah-7)*.7));n.cool=Math.max(0,(n.cool||0)-dt);if(ah<25&&n.cool<=0&&TUv('honk','an')!='aus'){honk(n,Math.hypot(dx,dz));n.cool=3;if(Math.random()<.4)speak(n,'car',Math.hypot(dx,dz))}}
   n.v+=clamp(vt-n.v,-9*dt,3*dt);n.f+=n.dir*n.v*dt/HSPC;if(n.f>NH-3)n.f=3;if(n.f<2)n.f=NH-4;
   const q=along(hwy,n.f,false),tx=q.tx*n.dir,tz=q.tz*n.dir;n.x=q.x-tz*n.lane;n.z=q.z+tx*n.lane;n.y=q.y+.045;n.yaw=Math.atan2(tx,tz);n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(0,n.yaw-Math.PI/2,Math.atan((q.dy||0)*n.dir));continue}const car=n.type=='car';let vt;n.cool=Math.max(0,(n.cool||0)-dt);n.hz=n.hz||(.9+Math.random()*.2);
  if(n.path){vt=5}else{const q=along(road,n.f,true);vt=car?(q.town?8.3:13.9):5.6}
  let gap=1e9;
  if(!n.path)for(const o of npcs){if(o===n||o.path||o.dir!==n.dir||Math.abs(o.lane-n.lane)>1)continue;let d=((o.f-n.f)*n.dir%NR+NR)%NR*SPC-(o.len+n.len)/2;if(d<gap)gap=d}
  const fx=Math.sin(n.yaw),fz=Math.cos(n.yaw),chk=(x,z,w)=>{const dx=x-n.x,dz=z-n.z,ah=dx*fx+dz*fz,lat=Math.abs(dx*fz-dz*fx);if(ah>0&&ah<28&&lat<w){const g2=ah-n.len/2-1.2;gap=Math.min(gap,g2);return g2}return 1e9};
  const pDist=Math.hypot(st.x-n.x,st.z-n.z),pg=n.pass>0?1e9:chk(st.x,st.z,car?1.9:1.2);if(RC.police)for(const c of cops)chk(c.x,c.z,2.3);
  // Du stehst im Weg: erst hupen, dann meckern, dann außen rum fahren
  if(pg<14&&n.v<3&&!n.path){n.block=(n.block||0)+dt;if(n.block>.9&&n.cool<=0&&TUv('honk','an')!='aus'){honk(n,pDist);n.cool=2.5+Math.random()*2;n.honks=(n.honks||0)+1;if(n.honks==2||n.honks>3&&Math.random()<.5)speak(n,car?'car':'scoot',pDist)}if(n.block>4){n.pass=4.5;n.block=0;n.honks=0}}else n.block=Math.max(0,(n.block||0)-dt*.5);
  if(n.pass>0)n.pass-=dt;n.side=lerp(n.side||0,n.pass>0?(car?-2.6:-1.6):0,Math.min(1,dt*1.5));
  if(gap<35)vt=Math.min(vt,Math.max(0,(gap-1.5)*.7));
  if(n.rf===undefined)n.rf=car&&Math.random()<.35?1.7:1;if(gap>=35)vt*=n.rf;n.v+=clamp(vt-n.v,-8*dt,(car?2.6:1.6)*dt);
  let q;if(n.path){n.f+=n.dir*n.v*dt/PSPC;if(n.f>NPth-3)n.dir=-1;if(n.f<2)n.dir=1;q=along(path,n.f,false)}else{n.f=((n.f+n.dir*n.v*dt/SPC)%NR+NR)%NR;q=along(road,n.f,true)}
  const tx=q.tx*n.dir,tz=q.tz*n.dir,off=n.path?.5:n.lane+(n.side||0);n.x=q.x-tz*off;n.z=q.z+tx*off;
  n.y=Math.max(q.y+(n.path?.03:.04),n.path?rampH(n.x,n.z):-1e9);const yaw=Math.atan2(tx,tz),yr=n.lyaw===null?0:wrapA(yaw-n.lyaw)/Math.max(dt,1e-3);n.lyaw=yaw;n.yaw=yaw;
  n.g.position.set(n.x,n.y,n.z);n.g.rotation.set(car?0:clamp(-yr*n.v/G,-.5,.5),yaw-Math.PI/2,Math.atan((q.dy||0)*n.dir))}}

// ================= Audio =================
let synth=null,wind=null,roll=null,skid=null,squeal=null,grit=null;const AC=A.audio();
function noiseLoop(type,freq,q){if(!AC)return null;const n=AC.createBufferSource();const b=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;n.buffer=b;n.loop=true;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=AC.createGain();g.gain.value=0;n.connect(f).connect(g).connect(AC.destination);n.start();return {g,f}}
function sirenNode(){if(!AC)return null;const o=AC.createOscillator(),o2=AC.createOscillator();o.type='sawtooth';o2.type='square';const g2=AC.createGain();g2.gain.value=.45;
 const ws=AC.createWaveShaper(),cu=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;cu[i]=Math.tanh(x*2.2)}ws.curve=cu;
 const bp=AC.createBiquadFilter();bp.type='peaking';bp.frequency.value=1200;bp.gain.value=7;bp.Q.value=.8;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3200;
 const g=AC.createGain();g.gain.value=0;const pan=AC.createStereoPanner();o.connect(ws);o2.connect(g2).connect(ws);ws.connect(bp).connect(lp).connect(g).connect(pan).connect(AC.destination);o.start();o2.start();
 const det=AC.createGain();det.gain.value=1.003;return {o,o2,g,pan}}
function thud(v){if(!AC)return;const s=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*.3,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);s.buffer=b;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=220;const g=AC.createGain();g.gain.value=Math.min(1,v);s.connect(f).connect(g).connect(AC.destination);s.start()}

// ================= Spielzustand =================
const P=A.parts,keys={};let S=null;
const st=window.__s5st={x:0,y:0,z:0,yaw:0,vx:0,vz:0,vy:0,grounded:true,steer:0,thr:0,lean:0,pitch:0,wheelie:0,crash:0,cam:0,bat:1,mT:25,cT:25,used:0,score:0,
 trick:{yaw:0,pitch:0,bar:0,whip:0,barOn:0,whipOn:0,air:0,list:[]},orbit:{y:0,p:0,drag:false},wanted:0,busted:false,tmsg:0};
const L=.972,R_=.128,G=9.81;
// Reifenqualm / Dreck beim Wheelspin
const smoke=(()=>{const [c,g]=cv(128);const gr=g.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.5,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const pool=[];for(let i=0;i<48;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0,color:0xdddddd}));sp.visible=false;scene.add(sp);pool.push({sp,life:0,vx:0,vy:0,vz:0})}return {pool,k:0,acc:0}})();
function smokeStep(dt,surf){const on=TUv('smoke','an')!='aus'&&st.grounded&&(st.ws||0)>.15;if(on){smoke.acc+=dt*(18+st.ws*40);const fx=Math.sin(st.yaw),fz=Math.cos(st.yaw),rd=surf=='road'||surf=='sidewalk';
  while(smoke.acc>1){smoke.acc--;const q=smoke.pool[smoke.k++%smoke.pool.length];q.life=1;q.max=rd?1.6+Math.random():0.8+Math.random()*.5;q.sp.material.color.set(rd?0xe6e6e6:0x6b5236);q.sp.position.set(st.x+fx*L*.5+(Math.random()-.5)*.2,st.y+.12,st.z+fz*L*.5+(Math.random()-.5)*.2);
   q.vx=-fx*(1.5+Math.random()*2.5)+(Math.random()-.5);q.vz=-fz*(1.5+Math.random()*2.5)+(Math.random()-.5);q.vy=rd?.4+Math.random()*.6:1.2+Math.random();q.sp.visible=true}}else smoke.acc=0;
 for(const q of smoke.pool){if(q.life<=0)continue;q.life-=dt/q.max;if(q.life<=0){q.sp.visible=false;continue}const a=1-q.life;q.sp.position.x+=q.vx*dt;q.sp.position.y+=q.vy*dt;q.sp.position.z+=q.vz*dt;q.vx*=1-dt*1.5;q.vz*=1-dt*1.5;q.sp.scale.setScalar(.35+a*2.2);q.sp.material.opacity=q.life*(.55)}}let RC=A.cfg.ride;
function spawnAt(s,back){camInit=false;const yaw=Math.atan2(s.tx,s.tz)+(back?Math.PI:0);Object.assign(st,{x:s.x+(-s.tz)*-2,z:s.z+s.tx*-2,yaw,vx:0,vz:0,vy:0,grounded:true,steer:0,lean:0,pitch:0,wheelie:0,crash:0});st.y=surfH(st.x,st.z).h;st.wv=0;st.trick={yaw:0,pitch:0,bar:0,whip:0,barOn:0,whipOn:0,air:0,list:[]}}
const BAR=['handlebar','grips','display','throttle','buttons','brakelever'],FRONT=['stem','headlight','farm','fshock','fwheel','fbrake','ffender','fmotor'];
let REAR=[];
function steerRig(steerA,barA,whipA){const H=A.H(),piv=V(.332,H,0),ax=V(.332-.366,H-.47,0).normalize(),q=new THREE.Quaternion();
 const set=(g,ang)=>{q.setFromAxisAngle(ax,ang);g.quaternion.copy(q);g.position.copy(piv).sub(piv.clone().applyQuaternion(q))};
 for(const id of FRONT)set(P[id].group,steerA);for(const id of BAR)set(P[id].group,steerA+barA);
 for(const id of REAR)set(P[id].group,whipA);set(A.FRAME,whipA)}
function resetRig(){for(const d of A.P){const g=P[d.id].group;g.position.set(0,0,0);g.quaternion.identity()}A.FRAME.position.set(0,0,0);A.FRAME.quaternion.identity()}

// ================= Eingabe =================
const KM={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',KeyQ:'bar',KeyE:'whip',KeyX:'bfl',KeyF:'ffl'};
addEventListener('keydown',e=>{if(A.mode!='ride')return;if(e.target&&e.target.tagName=='INPUT')return;if(e.code=='KeyH'){togglePhone();return}if(e.code=='KeyB'&&S.cf&&S.cf.nitro=='an'&&!(st.nitroCd>0)){st.nitroT=3;st.nitroCd=8;showTrick('NITRO!','3 s doppelte Leistung');st.camShake=.15;return}if(KM[e.code]){keys[KM[e.code]]=true;e.preventDefault()}if(e.code=='KeyC')st.cam=(st.cam+1)%2;if((e.code=='ShiftLeft'||e.code=='ShiftRight')&&!e.repeat){st.wMode=!st.wMode;showTrick(st.wMode?'Wheelie-Modus AN':'Wheelie-Modus aus',st.wMode?'Gas geben zum Hochziehen · Bremse holt dich runter':'')}if(e.code=='KeyR')respawn();if(e.code=='KeyT'){if(A.cfg.tune.cruise=='an'){const v=st.vx*Math.sin(st.yaw)+st.vz*Math.cos(st.yaw);st.cruise=st.cruise?0:Math.max(1,v);showTrick(st.cruise?'Tempomat '+Math.round(st.cruise*3.6)+' km/h':'Tempomat aus')}else showTrick('Tempomat aus','Im Feintuning einschalten')}if(e.code=='KeyV'){RC.fp.y=0;RC.fp.p=-.5;A.save()}if(e.code=='Escape')leave()});
addEventListener('keyup',e=>{if(KM[e.code])keys[KM[e.code]]=false});
document.querySelectorAll('#touch button').forEach(b=>{b.addEventListener('pointerdown',e=>{keys[b.dataset.k]=true;e.preventDefault()});b.addEventListener('pointerup',()=>keys[b.dataset.k]=false);b.addEventListener('pointerleave',()=>keys[b.dataset.k]=false)});
const cvs=A.renderer.domElement;cvs.addEventListener('pointerdown',e=>{if(A.mode=='ride'&&e.target===cvs){st.orbit.drag=true;st.orbit.lx=e.clientX;st.orbit.ly=e.clientY}});
addEventListener('pointermove',e=>{if(st.orbit.drag){const dx=e.clientX-st.orbit.lx,dy=e.clientY-st.orbit.ly;if(st.cam==1){RC.fp.y-=dx*.004;RC.fp.p=clamp(RC.fp.p-dy*.004,-1.3,1)}else{st.orbit.y-=dx*.006;st.orbit.p=clamp(st.orbit.p+dy*.004,-.4,.9)}st.orbit.lx=e.clientX;st.orbit.ly=e.clientY}});
addEventListener('pointerup',()=>{if(st.orbit.drag&&st.cam==1)A.save();st.orbit.drag=false});
document.getElementById('back').onclick=()=>leave();
const modeBtns=()=>{document.getElementById('rmode').textContent=RC.free?'Freies Fahren':'Realistisch';document.getElementById('rpol').textContent='Polizei: '+(RC.police?'an':'aus');{const b=document.getElementById('rcrash');if(b)b.textContent='Stürze: '+(RC.nocrash?'aus':'an')}};
document.getElementById('rmode').onclick=()=>{RC.free=!RC.free;modeBtns();A.save();showTrick(RC.free?'Freies Fahren':'Realistisch',RC.free?'Kein Akku, keine Hitze, nichts geht kaputt':'Akku, Temperatur und Verschleiß zählen')};
document.getElementById('rpol').onclick=()=>{RC.police=!RC.police;modeBtns();A.save()};{const b=document.getElementById('rcrash');if(b)b.onclick=()=>{RC.nocrash=!RC.nocrash;modeBtns();A.save();A.toast(RC.nocrash?'Stürze aus – du prallst nur noch ab.':'Stürze an.')}}document.getElementById('cam').onclick=()=>st.cam=(st.cam+1)%2;
document.getElementById('bok').onclick=()=>{document.getElementById('busted').style.display='none';st.busted=false;spawnAt(spawnS);for(const c of cops)resetCop(c,(spawnS.i+700)%NR);st.wanted=0};
function respawn(){const n=near(st.x,st.z);let s=n?n.s:spawnS;if(!n||n.e>30){let bd=1e9;for(const r of road){const d=(r.x-st.x)**2+(r.z-st.z)**2;if(d<bd){bd=d;s=r}}}spawnAt(s)}
function leave(){clearCrashFx();if(synth)synth.stop();for(const n of [wind,roll,skid,squeal,grit])if(n)n.g.gain.value=0;for(const c of cops)if(c.siren)c.siren.g.gain.value=0;resetRig();headL.intensity=0;try{phone.style.display='none'}catch(e){}A.grade.uniforms.uSpeed.value=0;for(const d of A.P)for(const F of P[d.id].fasteners)if(F.state=='in'&&F.obj.parent===P[d.id].group)A.ROOT.attach(F.obj);inner.remove(A.ROOT);A.backToShop()}
const ui={spd:document.querySelector('#spd b'),g:document.getElementById('gauges'),trick:document.getElementById('trick'),want:document.getElementById('wanted'),mini:document.getElementById('mini').getContext('2d')};
function showTrick(t,sub){ui.trick.innerHTML=t+(sub?`<small>${sub}</small>`:'');ui.trick.style.opacity=1;clearTimeout(showTrick.h);showTrick.h=setTimeout(()=>ui.trick.style.opacity=0,1800)}

// ================= Handy =================
const FRIENDS=[['Kevin','Dualtron Thunder 3'],['Leon','Kukirin G4 Max'],['Mia','Kaabo Mantis King GT']];rasers.forEach((n,i)=>{n.name=FRIENDS[i][0];n.ride=FRIENDS[i][1]});
const phone=document.createElement('div');phone.style.cssText='position:absolute;right:22px;bottom:140px;width:280px;height:540px;background:#0b0c0f;border:3px solid #2b2e35;border-radius:36px;box-shadow:0 24px 70px rgba(0,0,0,.65);display:none;pointer-events:auto;overflow:hidden;font:14px Inter,sans-serif;color:#eceef1';
document.getElementById('hud').appendChild(phone);let pPage='home';const chatLog=[];
const pBtn=document.createElement('button');pBtn.className='btn';pBtn.textContent='📱 Handy (H)';document.getElementById('rtop').appendChild(pBtn);pBtn.onclick=()=>togglePhone();
function togglePhone(){const on=phone.style.display=='none';phone.style.display=on?'block':'none';if(on){pPage='home';phoneUI()}}
const pE=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function phoneUI(){const now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const head=`<div style="display:flex;justify-content:space-between;padding:12px 22px 6px;font:600 13px Inter"><span>${clock}</span><span>5G ▮▮▮ ${Math.round(st.bat*100)}%</span></div>`;
 const back=`<button data-pp="home" style="all:unset;cursor:pointer;color:#ff6a13;font:600 14px Inter;padding:4px 16px">‹ Zurück</button>`;
 const app=(id,ic,n,col)=>`<button data-pp="${id}" style="all:unset;cursor:pointer;display:grid;justify-items:center;gap:6px;font-size:12px"><span style="width:56px;height:56px;border-radius:16px;background:${col};display:grid;place-items:center;font-size:26px">${ic}</span>${n}</button>`;
 let b='';
 if(pPage=='home')b=`<div style="padding:20px 16px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px 8px">${app('ctrl','⚙️',S.C.type=='vesc'?'VESC Tool':'Controller','#1f5fd6')}${app('ride','🛴','Rideout','#ff6a13')}${app('friends','👥','Freunde','#1fa34a')}${app('chat','💬','Chat','#7d3cff')}${app('shu','🔓','Scooter Hacking','#0e2a2e')}${app('gen','📄','Datei Generator','#2b2f36')}${app('set','🎛️','Einstellungen','#5a5f69')}${app('shop','🔧','Werkstatt','#444')}</div><div style="padding:0 20px;color:#9aa1ab;font-size:12px">${S.C.n} · ${Math.round(S.vmax*3.6)} km/h · ${S.pw} W</div>`;
 else if(pPage=='ride'){const c=crew,stt=c.follow?'Fährt mit dir':c.state=='flee'?'Auf der Flucht!':c.state=='stop'?'Burger-Pause beim LANGER':'Unterwegs';const d=Math.round(Math.hypot(st.x-c.m[0].x,st.z-c.m[0].z));
  b=back+`<div style="padding:6px 18px"><h3 style="font:600 20px Outfit;margin:4px 0">Rideout</h3><p style="color:#9aa1ab;margin:4px 0">8 Fahrer · ${stt} · ${d} m entfernt</p>
  ${c.follow?`<button class="btn wide" data-pa="rstop" style="margin:8px 0">Rideout beenden</button><button class="btn wide" data-pa="rwhee">Alle: Wheelies!</button>`:`<button class="btn on wide" data-pa="rstart" style="margin:8px 0">Rideout starten – alle zu mir</button>`}
  <p style="color:#9aa1ab;font-size:12px">Die Gang fährt hinter dir her und passt sich deinem Tempo an. Wenn die Polizei kommt, hauen sie trotzdem ab.</p></div>`}
 else if(pPage=='friends')b=back+`<div style="padding:6px 18px"><h3 style="font:600 20px Outfit;margin:4px 0">Freunde</h3>${rasers.map((n,i)=>{const d=Math.round(Math.hypot(st.x-n.x,st.z-n.z));return `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:9px 0;border-bottom:1px solid #22252b"><span><b>${pE(n.name)}</b><br><small style="color:#9aa1ab">${pE(n.ride)} · ${d} m</small></span><button class="btn ${n.follow?'':'on'}" data-pa="${n.follow?'funf':'fmeet'}" data-i="${i}" style="min-height:34px;padding:4px 10px">${n.follow?'Tschüss':'Treffen'}</button></div>`}).join('')}<p style="color:#9aa1ab;font-size:12px;margin-top:8px">Wer zum Treffen kommt, fährt mit dir zusammen.</p></div>`;
 else if(pPage=='chat')b=back+`<div style="display:flex;flex-direction:column;height:470px"><div id="pchat" style="flex:1;overflow:auto;padding:6px 14px;display:flex;flex-direction:column;gap:6px">${chatLog.map(m=>`<div style="align-self:${m.me?'flex-end':'flex-start'};max-width:80%;background:${m.me?'#ff6a13':'#22252b'};color:${m.me?'#140800':'#eceef1'};padding:7px 10px;border-radius:14px">${m.me?'':`<small style="color:#9aa1ab">${pE(m.who)}</small><br>`}${pE(m.t)}</div>`).join('')||'<p style="color:#9aa1ab">Schreib der Gang oder deinen Freunden.</p>'}</div>
  <div style="display:flex;flex-wrap:wrap;gap:4px;padding:4px 10px">${['Wo seid ihr?','Rennen?','Ab zum LANGER!','Wheelie-Contest!','Polizei!','Gute Fahrt!'].map(q=>`<button class="btn" data-q="${q}" style="min-height:28px;padding:3px 8px;font-size:12px">${q}</button>`).join('')}</div>
  <div style="display:flex;gap:6px;padding:6px 10px 12px"><input id="pin" placeholder="Nachricht …" style="flex:1;background:#16181c;border:1px solid #2b2e35;border-radius:18px;padding:8px 12px;color:#eceef1;font-size:15px"><button class="btn on" data-pa="send" style="min-height:36px;border-radius:18px">➤</button></div></div>`;
 else if(pPage=='gen')b=back+genUI();
 else if(pPage=='shu')b=back+shuUI();
 phone.innerHTML=head+b;const pc=phone.querySelector('#pchat');if(pc)pc.scrollTop=1e6;const lg=phone.querySelector('#shulog');if(lg)lg.scrollTop=1e6}
// ---------- Datei Generator (Custom-Firmware erstellen) ----------
const GEN={top:60,kw:2,phase:60,batt:40,fw:'aus',launch:'normal',regen:'normal',safety:'an',cruise:'an',grip:'normal',grav:'normal',inf:'aus',nitro:'aus',wsb:'aus',aero:'normal'};
// Versteckter Dev-Modus: Strg + Shift + K
let DEV=false;try{DEV=localStorage.getItem('s5dev')==='1'}catch(e){}
addEventListener('keydown',e=>{if(e.ctrlKey&&e.shiftKey&&e.code=='KeyK'){DEV=!DEV;try{localStorage.setItem('s5dev',DEV?'1':'0')}catch(_){}A.toast(DEV?'🧪 DEV-MODUS AKTIV – Datei Generator entsperrt':'Dev-Modus aus',1);if(phone.style.display!='none')phoneUI();e.preventDefault()}});
const fld=(k,l,u,min,max,step)=>`<label style="display:block;font-size:12px;color:#9aa1ab;margin:7px 0 2px">${l}: <b style="color:#eceef1" id="gv_${k}">${GEN[k]}${u}</b></label><input type="range" data-gk="${k}" data-u="${u}" min="${min}" max="${max}" step="${step}" value="${GEN[k]}" style="width:100%;accent-color:#2ee6d6">`;
const sel=(k,l,opts)=>`<label style="display:block;font-size:12px;color:#9aa1ab;margin:7px 0 2px">${l}</label><select data-gk="${k}" style="width:100%;background:#16181c;border:1px solid #2b2e35;border-radius:8px;padding:6px;color:#eceef1">${opts.map(([v,t])=>`<option value="${v}" ${GEN[k]==v?'selected':''}>${t}</option>`).join('')}</select>`;
function genUI(){const files=A.cfg.cfw.files;return `<div style="padding:2px 16px 12px;height:470px;overflow:auto"><h3 style="font:600 19px Outfit;margin:4px 0">Datei Generator</h3><p style="color:#9aa1ab;font-size:12px;margin:2px 0 6px">Custom-Firmware für: <b style="color:#eceef1">${pE(A.modelName())}</b></p>
 ${DEV?'<div style="background:#3a0d0d;border:1px solid #ff3b3b;color:#ff8080;border-radius:8px;padding:6px 8px;font:700 12px JetBrains Mono,monospace;margin:4px 0">🧪 DEV MODE · keine Limits</div>':''}${fld('top','Höchstgeschwindigkeit',' km/h',20,DEV?999:400,5)}${fld('kw','Max. Leistung',' kW',.3,DEV?2000:500,.1)}${fld('phase','Phasenstrom',' A',20,DEV?5000:1000,5)}${fld('batt','Akkustrom',' A',10,DEV?5000:1500,5)}
 ${sel('fw','Feldschwächung / Drehzahlsperre aus',[['aus','Aus – Motor begrenzt'],['an','An – nur das km/h-Limit zählt']])}${sel('launch','Anfahren',[['sanft','Sanft'],['normal','Normal'],['brutal','Brutal']])}${sel('regen','Rekuperation',[['aus','Aus'],['normal','Normal'],['stark','Stark']])}${sel('safety','Temperaturschutz',[['an','An (drosselt bei Hitze)'],['aus','Aus – kann durchbrennen']])}${sel('cruise','Tempomat',[['an','An'],['aus','Aus']])}
 ${DEV?`<h4 style="margin:12px 0 2px;font:700 13px JetBrains Mono,monospace;color:#ff6b6b">DEV-OPTIONEN</h4>${sel('grip','Traktion',[['normal','Normal'],['x2','Traktionskontrolle aus + Grip ×2'],['x5','Klebereifen ×5']])}${sel('grav','Schwerkraft',[['normal','Erde'],['mond','Mond (weite Sprünge)'],['schwer','Doppelt']])}${sel('inf','Akku',[['aus','Normal'],['an','Unendlich']])}${sel('nitro','Nitro (Taste B)',[['aus','Aus'],['an','An – 3 s doppelte Leistung']])}${sel('wsb','Wheelspin-Boost',[['aus','Aus'],['an','An – Vorderrad qualmt immer']])}${sel('aero','Luftwiderstand',[['normal','Normal'],['wenig','Windschnittig (−70 %) für 600+ km/h']])}`:''}
 <button class="btn on" data-pa="gmake" style="width:100%;margin-top:10px">Datei erstellen</button>
 <p style="color:#9aa1ab;font-size:11.5px">Feldschwächung an + viel Leistung. Richtwerte: 100 kW ≈ 240 km/h, 200 kW ≈ 300 km/h, 500 kW ≈ 410 km/h. Nur Privatgelände 😉</p>
 <h4 style="margin:10px 0 4px;font:600 14px Outfit">Meine Dateien (${files.length})</h4>${files.slice().reverse().map(f=>`<div style="font:12px 'JetBrains Mono',monospace;padding:5px 0;border-bottom:1px solid #22252b;color:#cfd4da">${pE(f.name)}</div>`).join('')||'<p style="color:#9aa1ab;font-size:12px">Noch keine Datei.</p>'}</div>`}
phone.addEventListener('input',e=>{const k=e.target.dataset.gk;if(!k)return;const v=e.target.type=='range'?+e.target.value:e.target.value;GEN[k]=v;const l=document.getElementById('gv_'+k);if(l)l.textContent=v+(e.target.dataset.u||'')});
// ---------- Scooter Hacking Utility ----------
const shu={page:'scan',dev:null,list:null,busy:false,prog:0,log:[],file:null};
const hex=()=>Math.floor(Math.random()*65535).toString(16).toUpperCase().padStart(4,'0');let myMac=null;
function shuUI(){const C='#2ee6d6',hdr=`<div style="background:#0e2a2e;padding:10px 16px;font:600 15px Outfit;color:${C};letter-spacing:.3px">ScooterHacking Utility <small style="color:#7fb8b3;font:11px Inter">v2.4</small></div>`;
 if(shu.page=='scan'){return hdr+`<div style="padding:12px 16px">${shu.list?`<p style="color:#9aa1ab;font-size:12px;margin:0 0 6px">Gefundene Geräte</p>${shu.list.map((d,i)=>`<button data-pa="sdev" data-i="${i}" style="all:unset;cursor:pointer;display:flex;justify-content:space-between;width:100%;padding:10px 4px;border-bottom:1px solid #22252b"><span><b>${pE(d.name)}</b><br><small style="color:#9aa1ab;font-family:'JetBrains Mono',monospace">${d.mac}</small></span><span style="color:${C}">${d.rssi} dBm</span></button>`).join('')}`:'<p style="color:#9aa1ab">Tippe auf Scannen, um Roller in der Nähe zu finden.</p>'}
  <button class="btn" data-pa="sscan" style="width:100%;margin-top:10px;background:${C};color:#032;font-weight:600">${shu.busy?'Suche …':'Scannen'}</button><p style="color:#9aa1ab;font-size:11.5px">Roller muss eingeschaltet sein.</p></div>`}
 const d=shu.dev,cf=A.cfg.cfw,unl=!!cf.unlocked[A.modelId()],fl=cf.flashed&&cf.flashed.model===A.modelId()?cf.flashed:null;
 const row=(a,b)=>`<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:3px 0"><span style="color:#9aa1ab">${a}</span><span style="font-family:'JetBrains Mono',monospace">${b}</span></div>`;
 return hdr+`<div style="padding:8px 16px;height:440px;overflow:auto"><b>${pE(d.name)}</b> <small style="color:${C}">● verbunden</small>
 ${row('Modell',pE(A.modelName()))}${row('Seriennr.',d.sn)}${row('ESC/DRV',fl?'CFW '+fl.top+'kmh':'1.5.5')}${row('BLE','1.2.0')}${row('BMS','1.3.2')}${row('Akku',Math.round(st.bat*100)+' %')}${row('Status',unl?'<span style="color:'+C+'">entsperrt</span>':'<span style="color:#ffb020">gesperrt</span>')}
 <div style="height:8px;background:#1b1e23;border-radius:4px;margin:8px 0;overflow:hidden"><div style="height:100%;width:${shu.prog}%;background:${C}"></div></div>
 <div id="shulog" style="height:96px;overflow:auto;background:#07080a;border-radius:8px;padding:6px 8px;font:11px 'JetBrains Mono',monospace;color:#9fe3dc">${shu.log.map(pE).join('<br>')||'Bereit.'}</div>
 ${!unl?`<button class="btn" data-pa="sunlock" style="width:100%;margin-top:8px">1. Roller freischalten</button>`:''}
 <label style="display:block;font-size:12px;color:#9aa1ab;margin:8px 0 2px">${unl?'2.':'2. (erst freischalten)'} Datei laden</label><select data-pa2="sfile" style="width:100%;background:#16181c;border:1px solid #2b2e35;border-radius:8px;padding:6px;color:#eceef1" ${unl?'':'disabled'}><option value="">— Datei wählen —</option>${cf.files.map((f,i)=>`<option value="${i}" ${shu.file===i?'selected':''}>${pE(f.name)}</option>`).join('')}</select>
 <button class="btn" data-pa="sflash" style="width:100%;margin-top:8px;background:${unl&&shu.file!==null?C:'#22252b'};color:${unl&&shu.file!==null?'#032':'#777'};font-weight:600" ${unl&&shu.file!==null&&!shu.busy?'':'disabled'}>3. Flash starten</button>
 ${fl?`<button class="btn" data-pa="srestore" style="width:100%;margin-top:6px">Original-Firmware zurückspielen</button>`:''}<button class="btn" data-pa="sdisc" style="width:100%;margin-top:6px">Trennen</button></div>`}
phone.addEventListener('change',e=>{if(e.target.dataset.pa2=='sfile'){shu.file=e.target.value===''?null:+e.target.value;phoneUI()}});
function shuSteps(lines,ms,done,kind){shu.kind=kind||'';shu.busy=true;shu.log=[];shu.prog=0;let i=0;const go=()=>{if(Math.hypot(st.vx,st.vz)>.8){shu.log.push('✖ ABGEBROCHEN – Roller bewegt sich!');if(shu.kind=='flash'&&shu.prog>20){A.cfg.cfw.bricked=A.cfg.cfw.bricked||{};A.cfg.cfw.bricked[A.modelId()]=true;A.save();shu.log.push('✖ Controller antwortet nicht mehr – GEBRICKT');showTrick('Controller gebrickt! 💀','Nur noch das Rücklicht blinkt – Rettung: ST-Link in der Werkstatt')}shu.busy=false;shu.prog=0;phoneUI();return}
  if(!A.isOn()){shu.log.push('✖ Verbindung verloren – Roller aus');shu.busy=false;phoneUI();return}
  shu.log.push(lines[i]);shu.prog=Math.round((i+1)/lines.length*100);i++;if(pPage=='shu')phoneUI();if(i<lines.length)setTimeout(go,ms*(.6+Math.random()*.8));else{shu.busy=false;done();if(pPage=='shu')phoneUI()}};go()}
function shuAct(a,t){if(a=='sscan'){if(shu.busy)return;if(!A.isOn()){A.toast('Roller erst einschalten.',1);return}shu.busy=true;phoneUI();setTimeout(()=>{myMac=myMac||('D4:3B:'+hex().slice(0,2)+':'+hex().slice(2)+':'+hex().slice(0,2)+':'+hex().slice(2));
  shu.list=[{name:A.modelTag().replace(/\s/g,'')+'_'+hex(),mac:myMac,rssi:-38-Math.floor(Math.random()*6),mine:1},{name:'MIScooter'+Math.floor(1000+Math.random()*8999),mac:'C8:'+hex()+':'+hex(),rssi:-82},{name:'NBScooter'+Math.floor(1000+Math.random()*8999),mac:'E1:'+hex()+':'+hex(),rssi:-90}];shu.busy=false;phoneUI()},1600);return}
 if(a=='sdev'){const d=shu.list[+t.dataset.i];if(!d.mine){A.toast('Verbindung abgelehnt – das ist nicht dein Roller.',1);return}shu.dev=Object.assign({sn:'S5'+hex()+hex()},d);shu.page='dev';shu.log=['Verbinde mit '+d.mac+' …','Verbunden ✓'];shu.prog=0;phoneUI();return}
 if(a=='sdisc'){shu.page='scan';shu.dev=null;phoneUI();return}
 if(a=='sunlock'){if(shu.busy)return;shuSteps(['Sende Handshake … OK','Lese Gerätedaten … OK','Region: DE (eKFV, 20 km/h)','Prüfe Bootloader … OK','Schreibe Entsperr-Flag …','Neustart …','Entsperrt ✓ – Custom-Firmware jetzt möglich'],420,()=>{A.cfg.cfw.unlocked[A.modelId()]=true;A.save()});return}
 if(a=='sflash'){if(shu.busy||shu.file===null)return;if(A.bricked()){A.toast('Controller gebrickt – Bluetooth geht nicht. ST-Link in der Werkstatt benutzen!',1);return}if(st.bat<.15){A.toast('Akku unter 15 % – erst laden!',1);return}const f=A.cfg.cfw.files[shu.file];if(f.model!==A.modelId()){A.toast('Datei ist für '+f.modelName+' – falscher Roller!',1);return}
  const L=['Lade '+f.name+' …','Prüfe Signatur … OK','Lösche ESC-Flash …'];for(let b=8;b<=64;b+=8)L.push('Schreibe Block '+b+'/64 …');L.push('Prüfsumme … OK','Neustart des Controllers …','Fertig ✓ – CFW aktiv');
  shuSteps(L,380,()=>{A.cfg.cfw.flashed=Object.assign({},f);A.save();S=A.spec();A.refreshStats();if(f.cruise==='an')A.cfg.tune.cruise='an';A.cfg.tune.regen={aus:'aus',normal:'mittel',stark:'stark'}[f.regen]||'mittel';showTrick('CFW geflasht 🔓',`${f.top} km/h · ${f.kw} kW`);clicks2()},'flash');return}
 if(a=='srestore'){if(shu.busy)return;shuSteps(['Lade Original-Firmware …','Lösche ESC-Flash …','Schreibe Block 32/64 …','Schreibe Block 64/64 …','Prüfsumme … OK','Original wiederhergestellt ✓'],380,()=>{A.cfg.cfw.flashed=null;A.save();S=A.spec();A.refreshStats();showTrick('Original-Firmware','Roller ist wieder Stock')});return}
 if(a=='gmake'){const f=Object.assign({},GEN,{model:A.modelId(),modelName:A.modelName(),t:Date.now()});if(!DEV)Object.assign(f,{grip:'normal',grav:'normal',inf:'aus',nitro:'aus',wsb:'aus',aero:'normal'});f.name=('CFW_'+A.modelTag()+'_'+f.top+'kmh_'+f.kw+'kW'+(f.fw=='an'?'_FW':'')+(DEV?'_DEV':'')+'.zip').replace(/\s/g,'');A.cfg.cfw.files.push(f);if(A.cfg.cfw.files.length>20)A.cfg.cfw.files.shift();A.save();showTrick('Datei erstellt',f.name);phoneUI();return}}
function clicks2(){if(!AC)return;for(let i=0;i<3;i++){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=880+i*220;g.gain.value=.1;o.connect(g).connect(AC.destination);o.start(AC.currentTime+i*.12);o.stop(AC.currentTime+i*.12+.1)}}
function chatSend(t){t=t.trim();if(!t)return;chatLog.push({me:1,t});phoneUI();const l=t.toLowerCase();
 let who=null,bd=1e9;for(const n of [...rasers,...crew.m]){const d=Math.hypot(n.x-st.x,n.z-st.z);if(d<bd){bd=d;who=n}}
 const name=who&&who.name?who.name:'Jonas (Rideout)';let rep,act=null;const pk=a=>a[Math.floor(Math.random()*a.length)];
 if(/renn|race|wettrenn/.test(l)){rep=pk(['Rennen? Bin dabei! Komm zur A 66.','Easy Gap, ich warte am Start!']);act=()=>{const r0=rasers.find(n=>!n.onHwy);if(r0&&!race)askRace(r0)}}
 else if(/langer|burger|essen|hunger|pommes/.test(l)){rep=pk(['Ab zum LANGER, ich hab Hunger!','Burger klingt gut, wir kommen!','Der kleine Langer, Bruder!']);act=()=>{crew.follow=false;crew.state='ride';crew.f=(REST.i-crew.dir*40+NR)%NR}}
 else if(/wheelie/.test(l)){rep=pk(['Wheelie-Contest, let\'s go!','Vorderrad hoch, Leute!']);act=()=>{for(const n of [...crew.m,...rasers])n.forceW=performance.now()/1000+6}}
 else if(/polizei|bullen|cops/.test(l)){rep=pk(['Wo?! Alle abhauen!','Verteilt euch!']);act=()=>{crew.follow=false;crew.state='flee';crew.t=25}}
 else if(/wo seid|wo bist|komm|treffen|rideout/.test(l)){rep=pk(['Wir kommen zu dir!','Bleib wo du bist, wir sind gleich da!']);act=()=>startCrew()}
 else if(/hallo|hi|hey|yo|moin|servus/.test(l))rep=pk(['Yo, was geht?','Hey Bruder!','Servus!']);
 else if(/roller|setup|vesc|volt|ampere|motor/.test(l))rep=pk(['Mein Roller hat 72 Volt, Bruder!','Ich hab nen VESC drin, 150 Ampere!','Dual-Motor, Allrad, easy.']);
 else if(/gute fahrt|tschüss|ciao|bye/.test(l))rep=pk(['Dir auch, pass auf!','Ciao, bis später!']);
 else rep=pk(['Haha, easy.','Klar, Bruder.','Sheesh.','Ich fahr grad, schreib später!','Safe.']);
 setTimeout(()=>{chatLog.push({who:name,t:rep});if(pPage=='chat')phoneUI();bub.textContent='💬 '+name+': '+rep;bub.style.opacity=1;clearTimeout(bub.h);bub.h=setTimeout(()=>bub.style.opacity=0,3000);
  sayText(who||crew.m[0],rep,.9);if(act)act()},900+Math.random()*900)}
function startCrew(){const c=crew;if(c.state=='flee'){showTrick('Geht gerade nicht','Die Gang ist auf der Flucht');return}c.follow=true;c.state='ride';c.followBase=9;for(const n of c.m){const q=trailAt(70+Math.random()*30);if(Math.hypot(n.x-st.x,n.z-st.z)>170){n.x=q.x;n.z=q.z}n.lyaw=null}showTrick('Rideout gestartet','Die Gang kommt zu dir!')}
phone.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.pp){if(t.dataset.pp=='ctrl'){A.openCtrl();return}if(t.dataset.pp=='set'){A.openTune();return}if(t.dataset.pp=='shop'){togglePhone();leave();return}if(t.dataset.pp=='shu'&&!shu.dev)shu.page='scan';pPage=t.dataset.pp;phoneUI();return}
 if(t.dataset.q){chatSend(t.dataset.q);return}const a=t.dataset.pa;
 if(a=='rstart'){startCrew();phoneUI()}else if(a=='rstop'){crew.follow=false;crew.f=(near(st.x,st.z)?.s.i??crew.f);showTrick('Rideout beendet','Die Gang fährt alleine weiter');phoneUI()}
 else if(a=='rwhee'){for(const n of crew.m)n.forceW=performance.now()/1000+6;phoneUI()}
 else if(a=='fmeet'){const n=rasers[+t.dataset.i];if(n.onHwy)return;n.follow=true;n.lyaw=null;if(Math.hypot(n.x-st.x,n.z-st.z)>170){const q=trailAt(80);n.x=q.x;n.z=q.z}speak(n,'buddy',10);phoneUI()}
 else if(a=='funf'){const n=rasers[+t.dataset.i];n.follow=false;const s0=near(n.x,n.z);n.f=s0&&!s0.s.hw?s0.s.i:Math.floor(Math.random()*NR);n.lyaw=null;phoneUI()}
 else if(a=='send'){const i=phone.querySelector('#pin');chatSend(i.value);}
 else if(a&&(a[0]=='s'||a=='gmake'))shuAct(a,t)});
phone.addEventListener('keydown',e=>{if(e.target.id=='pin'&&e.key=='Enter')chatSend(e.target.value);e.stopPropagation()});
setInterval(()=>{if(A.mode=='ride'&&phone.style.display!='none'&&pPage!='chat'&&pPage!='gen'&&!(pPage=='shu'&&phone.contains(document.activeElement)&&document.activeElement.tagName=='SELECT'))phoneUI()},2000);

// ================= Kollision =================
function collide(){const sp=Math.hypot(st.vx,st.vz);
 const k=tk(st.x,st.z);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=TG.get(k+i*10007+j);if(!b)continue;for(const t of b){const dx=st.x-t.x,dz=st.z-t.z,d=Math.hypot(dx,dz),r=t.r+.35;if(d<r){if(sp>4.5&&!st.crash)return crash('Baum!');st.x=t.x+dx/d*r;st.z=t.z+dz/d*r;st.vx*=.3;st.vz*=.3}}}
 for(const b of obbs){const dx=st.x-b.x,dz=st.z-b.z,rr=b.hx+b.hz+2;if(dx*dx+dz*dz>rr*rr)continue;const c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;
  if(b.garage)continue;
  const px=b.hx+.35-Math.abs(lx),pz=b.hz+.35-Math.abs(lz);if(px>0&&pz>0){if(sp>5&&!st.crash)return crash(b.car?'Ins Auto gekracht!':'Hauswand!');let nx=0,nz=0;if(px<pz)nx=Math.sign(lx)*px;else nz=Math.sign(lz)*pz;st.x+=nx*c+nz*s;st.z+=-nx*s+nz*c;st.vx*=.2;st.vz*=.2}}
 for(const n of npcs){const fx=Math.sin(n.yaw),fz=Math.cos(n.yaw),rr=n.type=='car'?1.05:.45;for(const o of (n.type=='car'?[-1.5,0,1.5]:[0])){const cx=n.x+fx*o,cz=n.z+fz*o,dx=st.x-cx,dz=st.z-cz,d=Math.hypot(dx,dz)||1;if(d<rr+.35){const rel=Math.hypot(st.vx-fx*n.v,st.vz-fz*n.v);if(rel>3.5&&!st.crash){if(n.type=='car'){honk(n,2);setTimeout(()=>speak(n,'crash',3),500)}else speak(n,'scoot',2);n.v=0;return crash(n.type=='car'?'Unfall mit einem Auto!':'Mit einem anderen Roller zusammengestoßen!')}st.x=cx+dx/d*(rr+.35);st.z=cz+dz/d*(rr+.35)}}}
 for(const c of cops){if(!RC.police)break;const dx=st.x-c.x,dz=st.z-c.z,d=Math.hypot(dx,dz);if(d<1.6&&!st.crash){const rel=Math.hypot(st.vx-Math.sin(c.yaw)*c.v,st.vz-Math.cos(c.yaw)*c.v);if(rel>4)return crash('Polizeiauto gerammt!',true)}}}
// ---------- Heftige Stürze: Fahrer fliegt, Teile fliegen, Funken, Zeitlupe ----------
const RFLY={on:false,v:V(),spin:V(),slide:false},DEB=[],SPK=(()=>{const [c,g]=cv(64);const gr=g.createRadialGradient(32,32,1,32,32,30);gr.addColorStop(0,'rgba(255,255,220,1)');gr.addColorStop(.3,'rgba(255,170,40,.9)');gr.addColorStop(1,'rgba(255,90,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
 const t=new THREE.CanvasTexture(c);const pool=[];for(let i=0;i<60;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));s.visible=false;s.scale.setScalar(.12);scene.add(s);pool.push({s,v:V(),life:0})}return {pool,k:0}})();
function spark(x,y,z,n,sp){for(let i=0;i<n;i++){const q=SPK.pool[SPK.k++%SPK.pool.length];q.s.position.set(x,y,z);q.v.set((Math.random()-.5)*4+(Math.random()-.5)*sp*.3,Math.random()*2.5,(Math.random()-.5)*4);q.life=.25+Math.random()*.35;q.s.visible=true}}
function fxStep(dt){for(const q of SPK.pool){if(q.life<=0)continue;q.life-=dt;if(q.life<=0){q.s.visible=false;continue}q.v.y-=G*dt;q.s.position.addScaledVector(q.v,dt);q.s.material.opacity=Math.min(1,q.life*3)}
 for(const d of DEB){if(d.rest)continue;d.v.y-=G*dt;d.m.position.addScaledVector(d.v,dt);{const n=hitWorld(d.m.position,.05);if(n)bounce(d.v,n,.4)}d.m.rotation.x+=d.w.x*dt;d.m.rotation.y+=d.w.y*dt;d.m.rotation.z+=d.w.z*dt;const gh=surfH(d.m.position.x,d.m.position.z).h+.02;if(d.m.position.y<gh){d.m.position.y=gh;d.v.y=Math.abs(d.v.y)*.3;d.v.x*=.6;d.v.z*=.6;d.w.multiplyScalar(.5);if(Math.hypot(d.v.x,d.v.z)<.3&&d.v.y<.5)d.rest=true}}}
const DM=[new THREE.MeshStandardMaterial({color:0x111111,roughness:.6}),new THREE.MeshStandardMaterial({color:0xff6a13,roughness:.4,metalness:.3}),new THREE.MeshStandardMaterial({color:0xb0b4ba,roughness:.3,metalness:.9}),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.1,transparent:true,opacity:.7})];
function clearCrashFx(){for(const d of DEB){scene.remove(d.m);d.m.geometry.dispose()}DEB.length=0;if(RFLY.on){inner.attach(rider);rider.position.set(0,0,0);rider.rotation.set(0,0,0);RFLY.on=false}}
// Kollision für Sturz-Objekte (Roller + Fahrer): gibt Schiebe-Normale zurück oder null
function hitWorld(p,rad){let hit=null;for(const b of obbs){const dx=p.x-b.x,dz=p.z-b.z,rr=b.hx+b.hz+2;if(dx*dx+dz*dz>rr*rr)continue;const c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c,px=b.hx+rad-Math.abs(lx),pz=b.hz+rad-Math.abs(lz);
  if(px>0&&pz>0){let nx=0,nz=0;if(px<pz)nx=Math.sign(lx)*px;else nz=Math.sign(lz)*pz;const wx=nx*c+nz*s,wz=-nx*s+nz*c;p.x+=wx;p.z+=wz;const l=Math.hypot(wx,wz)||1;hit={x:wx/l,z:wz/l}}}
 const k=tk(p.x,p.z);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=TG.get(k+i*10007+j);if(!b)continue;for(const t of b){const dx=p.x-t.x,dz=p.z-t.z,d=Math.hypot(dx,dz)||1e-3,r=t.r+rad;if(d<r){p.x=t.x+dx/d*r;p.z=t.z+dz/d*r;hit={x:dx/d,z:dz/d}}}}return hit}
function bounce(v,n,e){const vn=v.x*n.x+v.z*n.z;if(vn<0){v.x-=(1+e)*vn*n.x;v.z-=(1+e)*vn*n.z;v.x*=.6;v.z*=.6;return -vn}return 0}
window.__s5crash=m=>crash(m||"Test");
function crash(msg,cop){if(RC.nocrash){st.vx*=-.25;st.vz*=-.25;st.vy=Math.min(st.vy,0);thud(.5);st.camShake=Math.max(st.camShake||0,.05);return}const sp=Math.hypot(st.vx,st.vz);st.ccDir=null;camPos.copy(camera.position);st.crash=sp>8?4:3;st.slow=sp>6?1.6:0;st.crashSpin=V((Math.random()-.5)*8,(Math.random()-.5)*6,(Math.random()-.5)*8);showTrick('Sturz!',msg);thud(1);clearCrashFx();
 scene.attach(rider);RFLY.on=true;RFLY.slide=false;RFLY.v.set(st.vx*.92,2.2+sp*.12+Math.random()*1.5,st.vz*.92);RFLY.spin.set((Math.random()-.5)*4,(Math.random()-.5)*3,-(3+sp*.25));
 const nDeb=Math.min(16,4+Math.floor(sp*.6));for(let i=0;i<nDeb;i++){const s=.02+Math.random()*.06,g=Math.random()<.5?new THREE.BoxGeometry(s,s*.4,s*1.5):new THREE.TetrahedronGeometry(s);const mm=new THREE.Mesh(g,DM[Math.floor(Math.random()*DM.length)]);mm.castShadow=true;mm.position.set(st.x,st.y+.4,st.z);scene.add(mm);
  DEB.push({m:mm,v:V(st.vx*(.4+Math.random()*.6)+(Math.random()-.5)*5,1+Math.random()*4,st.vz*(.4+Math.random()*.6)+(Math.random()-.5)*5),w:V(Math.random()*20,Math.random()*20,Math.random()*20)})}
 spark(st.x,st.y+.15,st.z,Math.min(40,Math.floor(sp*2)),sp);
 if(!RC.free){A.addDamage(Math.min(.35,.04+sp*.012));if(sp>11){const pool=['headlight','ffender','rfender','taillight','led','display'];const k=[];for(const id of pool)if(Math.random()<Math.min(.6,(sp-11)*.03)){const n=A.breakPart(id);if(n)k.push(n)}if(k.length)setTimeout(()=>A.toast('Kaputt beim Sturz: '+k.join(', '),1),900)}}st.trick={yaw:0,pitch:0,bar:0,whip:0,barOn:0,whipOn:0,air:0,list:[]};if(cop||st.wanted)st.crashCop=true}

// ================= Polizei-KI =================
function resetCop(c,i){const s=road[i];Object.assign(c,{x:s.x,z:s.z,y:s.y,yaw:Math.atan2(s.tx,s.tz),v:12,ri:i,state:'patrol',lost:0,bust:0})}
function copUpdate(c,dt,T){c.g.visible=RC.police;if(!RC.police){if(c.state=='chase'){c.state='patrol';st.wanted=0}if(c.siren)c.siren.g.gain.value=0;c.g.userData.l1.intensity=c.g.userData.l2.intensity=0;return}const px=st.x,pz=st.z,dx=px-c.x,dz=pz-c.z,dist=Math.hypot(dx,dz),pSp=Math.hypot(st.vx,st.vz);let tx,tz,vt;
 const onRoad=surfH(px,pz).surf=='road'||surfH(px,pz).surf=='sidewalk';
 if(c.state=='patrol'){const s=road[((c.ri+12*c.dir)%NR+NR)%NR];tx=s.x-s.tz*c.dir*1.75;tz=s.z+s.tx*c.dir*1.75;vt=s.area?9:13;const cs=road[c.ri%NR];if((c.x-cs.x)**2+(c.z-cs.z)**2<90)c.ri=((c.ri+c.dir)%NR+NR)%NR;
  if(dist<75&&((pSp>21.5/3.6&&onRoad)||st.trick.air>.4)&&!st.busted){c.state='chase';c.say=0;st.wanted=Math.max(st.wanted,1);showTrick('Polizei!',pSp>21.5/3.6?`Zu schnell: ${Math.round(pSp*3.6)} km/h`:'Stunts auf öffentlicher Straße')}}
 else{// Verfolgung: immer HINTER dir bleiben, nicht vorbeiziehen
  const pfx=Math.sin(st.yaw),pfz=Math.cos(st.yaw),back=7+pSp*.35,ahead=(c.x-px)*pfx+(c.z-pz)*pfz;tx=px-pfx*back;tz=pz-pfz*back;const g=surfH(c.x,c.z);const vmaxC=g.surf=='road'?30:12;
  if(ahead>-3&&dist<25)vt=Math.max(0,pSp-5);else vt=Math.min(vmaxC,Math.max(0,(dist-back)*1.1+pSp));
  c.say-=dt;if(c.say<=0&&dist<70){speak(c,'cop',dist);c.say=6+Math.random()*4}
  if(dist>150){c.lost+=dt;if(c.lost>8){c.state='patrol';let bd=1e9;for(const r of road){const d=(r.x-c.x)**2+(r.z-c.z)**2;if(d<bd){bd=d;c.ri=r.i}}if(cops.every(q=>q.state=='patrol')){st.wanted=0;showTrick('Entkommen!','+1000')}}}else c.lost=Math.max(0,c.lost-dt*.5);
  if(dist<8&&pSp<2.5&&!st.crash&&ahead<1){c.bust+=dt;if(c.bust>1.6)busted()}else c.bust=Math.max(0,c.bust-dt);if(st.crashCop&&dist<12&&!st.busted){busted()}}
 // Ausweichen (Bäume)
 const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);let ax=0,az=0;const k=tk(c.x+fx*5,c.z+fz*5);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=TG.get(k+i*10007+j);if(!b)continue;for(const t of b){const ex=c.x+fx*5-t.x,ez=c.z+fz*5-t.z,d=Math.hypot(ex,ez);if(d<4.5){ax+=ex/d*(4.5-d);az+=ez/d*(4.5-d)}}}
 let want=Math.atan2(tx-c.x+ax*3,tz-c.z+az*3),diff=wrapA(want-c.yaw);const steer=clamp(diff*1.6,-.6,.6);
 c.v+=clamp(vt-c.v,-9*dt,(c.v<15?6:3.5)*dt);if(Math.abs(diff)>1.2&&c.v>8)c.v-=6*dt;c.yaw+=c.v*Math.tan(steer)/2.7*dt;c.x+=Math.sin(c.yaw)*c.v*dt;c.z+=Math.cos(c.yaw)*c.v*dt;
 for(const t of (TG.get(tk(c.x,c.z))||[])){const ex=c.x-t.x,ez=c.z-t.z,d=Math.hypot(ex,ez);if(d<1.8){c.x=t.x+ex/d*1.8;c.z=t.z+ez/d*1.8;c.v*=.5}}
 const f=surfH(c.x+fx*1.4,c.z+fz*1.4).h,b=surfH(c.x-fx*1.4,c.z-fz*1.4).h,rx=Math.cos(c.yaw),rz=-Math.sin(c.yaw),l=surfH(c.x+rx*.85,c.z+rz*.85).h,r=surfH(c.x-rx*.85,c.z-rz*.85).h;
 c.y=lerp(c.y,(f+b+l+r)/4,Math.min(1,dt*10));c.g.position.set(c.x,c.y,c.z);c.g.rotation.order='YZX';c.g.rotation.set(Math.atan2(l-r,1.7),c.yaw-Math.PI/2,Math.atan2(f-b,2.8));
 const on=c.state=='chase',ph=Math.sin(T*14)>0,u=c.g.userData;u.b1.emissiveIntensity=on&&ph?8:on?.2:0;u.b2.emissiveIntensity=on&&!ph?8:on?.2:0;u.l1.intensity=on&&ph?60:0;u.l2.intensity=on&&!ph?60:0;
 if(!c.siren)c.siren=sirenNode();if(c.siren){const t=AC.currentTime,vol=on?Math.min(.08,6/Math.max(8,dist)):0;c.siren.g.gain.setTargetAtTime(vol,t,.1);const f0=(Math.floor((T+c.ph)/.62)%2?440:587)*(1+clamp(-(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/Math.max(dist,1)*c.v/343,-.05,.05));c.siren.o2.frequency.setTargetAtTime(f0*1.003,t,.008);c.siren.o.frequency.setTargetAtTime((Math.floor((T+c.ph)/.62)%2?440:587)*(1+clamp(-(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/Math.max(dist,1)*c.v/343,-.05,.05)),t,.008);
  const camR=V(Math.cos(st.yaw),0,-Math.sin(st.yaw));c.siren.pan.pan.setTargetAtTime(clamp((-(dx)*camR.x-(dz)*camR.z)/Math.max(dist,1),-1,1)*.8,t,.1)}}
function busted(){if(st.busted)return;st.busted=true;const pSp=Math.hypot(st.vx,st.vz);document.getElementById('bmsg').textContent=`Bußgeld: ${st.wanted>1?250:120} € · Roller wird überprüft. Tipp: Über 20 km/h nur auf Privatgelände!`;document.getElementById('busted').style.display='grid';st.vx=st.vz=0;for(const c of cops)c.state='patrol';st.crashCop=false}

// ================= Update =================
let frame=0;
const LO={};function looseCalc(){for(const d of A.P)LO[d.id]=A.looseOf(d.id)}
function update(dt,T){if(st.slow>0){st.slow-=dt;dt*=lerp(1,.22,Math.min(1,st.slow/1.6*1.2))}frame++;if(frame%30==0&&document.getElementById('vesc').style.display=='none')S=A.spec();if(frame%20==1)looseCalc();if(st.busted){camUpdate(dt);return}
 const p=P,s=S;const rearOn=s.drive!='front'&&p.motor.present&&(RC.free||!p.motor.broken)&&p.rwheel.present,frontOn=s.drive!='rear'&&!!s.fm&&p.fmotor.present&&p.fwheel.present;const wk=Math.max(LO.battery||0,LO.controller||0,LO.throttle||0);if(wk>0){st.wkT=(st.wkT||0)-dt;if(st.wkT<=0){st.wkOff=Math.random()<wk*.6;st.wkT=.08+Math.random()*(st.wkOff?.5:1.6)}}else st.wkOff=false;
 const drive=!st.wkOff&&A.elecOn()&&p.controller.present&&!A.bricked()&&(RC.free||!p.controller.broken)&&p.throttle.present&&(rearOn||frontOn);const TU=A.cfg.tune;
 // Eingaben
 const gpd=[...(navigator.getGamepads?navigator.getGamepads():[])].find(g=>g&&g.connected),gp={steer:0,gas:0,brake:0,jump:false,lean:false,bar:false,whip:false};
 if(gpd){const ax=gpd.axes,b=gpd.buttons,bv=i=>b[i]?b[i].value:0,bp=i=>!!(b[i]&&b[i].pressed);gp.steer=Math.abs(ax[0])>.12?ax[0]:0;gp.gas=bv(7);gp.brake=bv(6);gp.jump=bp(0);gp.lean=bp(4);gp.bar=bp(2);gp.whip=bp(1);
  if(bp(3)&&!st.gpY)st.cam=(st.cam+1)%2;st.gpY=bp(3);const cx=Math.abs(ax[2]||0)>.15?ax[2]:0,cy=Math.abs(ax[3]||0)>.15?ax[3]:0;
  if(st.cam==1){RC.fp.y-=cx*dt*2.2;RC.fp.p=clamp(RC.fp.p-cy*dt*1.8,-1.3,1)}else if(cx||cy){st.orbit.y-=cx*dt*2.5;st.orbit.p=clamp(st.orbit.p+cy*dt*1.5,-.4,.9)}}
 const kIn=(keys.right?1:0)-(keys.left?1:0),SR={sanft:[.45,1.1,2.6],normal:[.9,2.2,4],direkt:[2.8,4,7]}[A.cfg.tune.steer||'normal']||[.9,2.2,4];
 if(kIn){if(st.kSt&&Math.sign(kIn)!==Math.sign(st.kSt))st.kSt*=Math.max(0,1-dt*8);st.kHold=(st.kHold||0)+dt;st.kSt=clamp((st.kSt||0)+kIn*dt*(SR[0]+st.kHold*SR[1]),-1,1)}else{st.kHold=0;st.kSt=(st.kSt||0)*Math.max(0,1-dt*SR[2])}
 const kSt=Math.sign(st.kSt||0)*Math.pow(Math.abs(st.kSt||0),1.5);
 const steerIn=clamp(kSt+gp.steer,-1,1),thrIn=Math.max(keys.gas?1:0,gp.gas,st.cruise?clamp((st.cruise-(st.vx*Math.sin(st.yaw)+st.vz*Math.cos(st.yaw)))*.5+.35,0,1):0),brakeIn=Math.max(keys.brake?1:0,gp.brake),lean=!!(st.wMode||gp.lean),jumpK=!!(keys.jump||gp.jump),barK=!!(keys.bar||gp.bar),whipK=!!(keys.whip||gp.whip);st.leanBack=lean;if(brakeIn>.1&&st.cruise){st.cruise=0;showTrick('Tempomat aus')}
 st.thr+=clamp(thrIn-st.thr,-dt*5,dt*(gpd?6:s.C.type=='vesc'?1.8:1.3)*({sanft:.6,normal:1,hart:1.8}[TU.launch]||1)*(s.cf?{sanft:.7,normal:1,brutal:2.2}[s.cf.launch]||1:1));const thrC=s.C.type=='vesc'&&A.cfg.vesc.curve=='expo'?st.thr*st.thr:st.thr;
 const fx=Math.sin(st.yaw),fz=Math.cos(st.yaw),rx=-Math.cos(st.yaw),rz=Math.sin(st.yaw);
 let vF=st.vx*fx+st.vz*fz,vL=st.vx*rx+st.vz*rz;
 const g0=surfH(st.x,st.z);const surf=g0.surf;
 const tireG=(t,sf)=>sf=='road'||sf=='sidewalk'||sf=='wood'?t.grip.road:sf=='dirt'?t.grip.dirt:t.grip.dirt*.85;
 const wf=q=>{const w=Math.min(1.2,q.wear||0);return w>=1?.4:1-.45*w},WFr=wf(p.fwheel),WRr=wf(p.rwheel);
 const lF=Math.max(LO.fwheel||0,LO.fmotor||0,LO.farm||0),lR=Math.max(LO.rwheel||0,LO.motor||0);
 const mu=s.gripMul*(surf=='grass'?.7:surf=='dirt'?.88:1.18)*(p.fwheel.present?(tireG(s.TF,surf)*WFr*(1-.35*lF)+tireG(s.T,surf)*WRr*(1-.35*lR))/2:tireG(s.T,surf)*WRr*.35);
 const crr=s.rollMul*{road:.012,sidewalk:.016,wood:.014,dirt:.03,grass:.055}[surf]/((s.T.rf+s.TF.rf)/2)+(p.fwheel.present?0:.25);
 const m=75+s.kg;
 if(st.crash>0){st.crash-=dt;const dec=Math.min(Math.hypot(st.vx,st.vz),6*dt);const sp=Math.hypot(st.vx,st.vz)||1;st.vx-=st.vx/sp*dec;st.vz-=st.vz/sp*dec;st.x+=st.vx*dt;st.z+=st.vz*dt;{const n=hitWorld(st,.45);if(n){const vv={x:st.vx,z:st.vz},imp=bounce(vv,n,.25);st.vx=vv.x;st.vz=vv.z;if(imp>2){thud(Math.min(1,imp/8));st.crashSpin.multiplyScalar(-.7);spark(st.x,st.y+.3,st.z,6,imp)}}}st.y=Math.max(surfH(st.x,st.z).h,st.y+st.vy*dt);st.vy-=G*dt;
  tgp.rotation.x+=st.crashSpin.x*dt;tgp.rotation.y+=st.crashSpin.y*dt;tgp.rotation.z+=st.crashSpin.z*dt;st.crashSpin.multiplyScalar(1-dt*1.5);
  {const ssp=Math.hypot(st.vx,st.vz),gs=surfH(st.x,st.z);if(ssp>1.5&&st.y-gs.h<.25&&(gs.surf=='road'||gs.surf=='sidewalk')&&Math.random()<dt*30)spark(st.x,st.y+.05,st.z,2,ssp)}
  if(RFLY.on){RFLY.v.y-=G*dt;rider.position.addScaledVector(RFLY.v,dt);{const n=hitWorld(rider.position,.4);if(n){const imp=bounce(RFLY.v,n,.2);if(imp>2){thud(Math.min(1,imp/7));RFLY.spin.set((Math.random()-.5)*6,(Math.random()-.5)*4,(Math.random()-.5)*6)}}}const gh=surfH(rider.position.x,rider.position.z),gy=gh.h+.12;
   if(rider.position.y<gy){rider.position.y=gy;if(RFLY.v.y<-2){RFLY.v.y=-RFLY.v.y*.28;thud(.6);RFLY.spin.multiplyScalar(.6)}else{RFLY.v.y=0;RFLY.slide=true}const fr=Math.min(1,dt*(gh.surf=='grass'?3.2:gh.surf=='dirt'?2.6:1.6));RFLY.v.x*=1-fr;RFLY.v.z*=1-fr;
    const rs=Math.hypot(RFLY.v.x,RFLY.v.z);if(rs>2&&(gh.surf=='road'||gh.surf=='sidewalk')&&Math.random()<dt*20)spark(rider.position.x,gy,rider.position.z,1,rs)}
   if(RFLY.slide){rider.rotation.z=lerp(rider.rotation.z,-Math.PI/2,Math.min(1,dt*4));rider.rotation.x*=1-Math.min(1,dt*3);rider.rotation.y+=RFLY.spin.y*dt*.3;RFLY.spin.multiplyScalar(1-dt*2)}else{rider.rotation.x+=RFLY.spin.x*dt;rider.rotation.y+=RFLY.spin.y*dt;rider.rotation.z+=RFLY.spin.z*dt}}
  if(st.crash<=0){tgp.rotation.set(0,0,0);clearCrashFx();rider.position.set(0,0,0);rider.rotation.set(0,0,0);if(st.crashCop&&cops.some(c=>c.state=='chase'&&Math.hypot(c.x-st.x,c.z-st.z)<25))busted();else{st.crashCop=false;respawn()}}
  place(dt);hud(vF);if(RFLY.on){// Sturzkamera folgt dem Fahrer
   const wp=rider.getWorldPosition(V()),hs=Math.hypot(RFLY.v.x,RFLY.v.z);if(hs>.8)st.ccDir=Math.atan2(RFLY.v.x,RFLY.v.z);const a=st.ccDir??st.yaw;
   const want=V(wp.x-Math.sin(a)*4.2,Math.max(wp.y+1.9,surfH(wp.x-Math.sin(a)*4.2,wp.z-Math.cos(a)*4.2).h+1.2),wp.z-Math.cos(a)*4.2);camPos.lerp(want,1-Math.exp(-dt*5));const hn=hitWorld(camPos,.3);
   camera.position.copy(camPos);sky.position.copy(camPos);camLook.lerp(V(wp.x,wp.y+.3,wp.z),1-Math.exp(-dt*12));camera.lookAt(camLook);camera.fov=lerp(camera.fov,62,dt*3);camera.updateProjectionMatrix()}else camUpdate(dt);for(const c of cops)copUpdate(c,dt,T);npcUpdate(dt);sounds(0,0,surf,0);fxStep(dt);
  {const ssp=Math.hypot(st.vx,st.vz)+(RFLY.on&&RFLY.slide?Math.hypot(RFLY.v.x,RFLY.v.z):0),tt=AC?AC.currentTime:0;if(grit)grit.g.gain.setTargetAtTime(Math.min(.28,ssp*.025),tt,.03);if(squeal){squeal.g.gain.setTargetAtTime((surf=='road'||surf=='sidewalk')?Math.min(.12,ssp*.012):0,tt,.03);squeal.f.frequency.setTargetAtTime(900+Math.random()*500,tt,.02)}}
  return}
 // Lenkung (geschwindigkeitsabhängig wie echt)
 const maxSteer=.42/(1+Math.max(0,vF)*.22);st.steer+=clamp(steerIn*maxSteer-st.steer,-dt*2.6,dt*2.6);
 let Fd=0,Iph=0,Ib=0;
 // Thermik / Derating
 const C=s.C,vc=A.cfg.vesc;const mLim=C.type=='vesc'?vc.tempMotor:120,cLim=C.type=='vesc'?vc.tempCtrl:85;
 const der=s.cf&&s.cf.safety==='aus'?1:Math.min(1-smooth((st.mT-mLim)/30),1-smooth((st.cT-cLim)/25));
 if(st.grounded){
  if(drive&&st.bat>0.01){const fT=s.phA*((rearOn?s.kt:0)+(frontOn?s.ktF:0))/R_,fP=(s.pwCap||s.battA*s.V*.9)/Math.max(vF,1.2),taper=1-smooth((vF-s.vmax*.96)/(s.vmax*.06));const nit=s.cf&&s.cf.nitro=='an'&&st.nitroT>0?2:1;Fd=thrC*Math.min(fT*nit,fP*nit)*Math.max(0,taper*(nit>1?1.15:1))*der*(st.bat<.08?.4:1);Fd=Math.min(Fd,.5*1.2*.55*(s.cf&&s.cf.aero=='wenig'?.3:1)*vF*vF+crr*m*G+mu*m*G*1.15*({x2:2,x5:5}[s.cf&&s.cf.grip]||1));Iph=Fd*R_/s.kt;Ib=Fd*Math.max(vF,0)/(s.V*.88)}
  // Wheelspin vorne: starker Frontmotor + viel Gas + wenig Tempo → Vorderrad dreht durch
  {const WSK={aus:0,leicht:.5,normal:1,stark:1.7}[TUv('ws','normal')]??1;let wsT=0;
   if(S.cf&&S.cf.wsb=='an'&&frontOn&&drive)wsT=Math.max(.9,thrC*1.3);else if(frontOn&&drive&&WSK>0&&st.bat>.01)wsT=WSK*clamp((s.pw-2200)/4500,0,1.2)*Math.pow(thrC,1.5)*clamp(1-vF/(surf=='road'||surf=='sidewalk'?14:20),0,1)*(1.18/Math.max(.5,mu));
   st.ws=lerp(st.ws||0,clamp(wsT,0,1.3),Math.min(1,dt*(wsT>(st.ws||0)?6:2.5)));
   if(st.ws>.05){Fd*=1-.22*Math.min(1,st.ws);st.yaw+=Math.sin(T*21+Math.sin(T*7))*st.ws*.05*clamp(vF,0,6)*dt}}
  let a=(Fd-.5*1.2*.55*(s.cf&&s.cf.aero=='wenig'?.3:1)*vF*vF-crr*m*G*Math.sign(vF))/m;
  const gf=surfH(st.x+fx*.6,st.z+fz*.6).h,gb=surfH(st.x-fx*.6,st.z-fz*.6).h,slope=(gf-gb)/1.2;a-=G*slope/Math.sqrt(1+slope*slope);
  vF+=a*dt;
  let brakeA=0;if(brakeIn>.03){const BK=({normal:[1,1],stark:[1.6,1.25],extrem:[2.4,1.8]}[TUv('brk','stark')])||[1.6,1.25];const dec=Math.min(mu*G*1.15*BK[1],(st.wheelie>.04?2.4:s.brakeDec*BK[0]*(1+Math.min(.5,Math.abs(vF)/60)))*(1-.6*Math.min(1,p.fbrake.wear||0))*(1-.7*(LO.fbrake||0))*(1-.5*(LO.brakelever||0))+(drive?{aus:0,schwach:.7,mittel:1.2,stark:2.2}[TU.regen]:0))*brakeIn;brakeA=dec;vF-=Math.sign(vF)*Math.min(Math.abs(vF),dec*dt);if(drive)Ib-=vF*20/(s.V)*brakeIn}
  if(vF<0&&brakeIn<.03)vF=Math.max(vF,-.5);if(brakeIn>.03&&vF<.2)vF=Math.max(0,vF);
  if(s.cf&&s.cf.inf=='an'){st.bat=1;st.used=0}
  if(st.nitroT>0)st.nitroT-=dt;if(st.nitroCd>0)st.nitroCd-=dt;
  // Lose Teile: Flattern, Lenkspiel, Abfallen
  {const sp=Math.abs(vF),lS=Math.max(LO.stem||0,LO.handlebar||0);if((lF||lR||lS)&&sp>2)st.yaw+=Math.sin(T*(17+sp*.6))*(lF*.8+lR*.4+lS*.6)*.04*Math.min(1,sp/8)*dt*6;
   if(!RC.free){const fall=(q,id,nm,lv,vmin)=>{if(q.present&&lv>=1&&sp>vmin&&Math.random()<dt*(.4+sp*.03)){A.dropPart(id);looseCalc();S=A.spec();crash(nm+' ist abgefallen – war nicht festgeschraubt!');return true}return false};
    if(fall(p.fwheel,'fwheel','Vorderrad',Math.max(LO.fwheel||0,LO.farm||0),4)||fall(p.rwheel,'rwheel','Hinterrad',LO.rwheel||0,4)||fall(p.stem,'stem','Lenkstange',LO.stem||0,6)||fall(p.handlebar,'handlebar','Lenker',LO.handlebar||0,6))return;
    if(lF>=.5&&lF<1&&sp>12&&Math.random()<dt*.02){crash('Vorderrad hat geflattert – Schrauben locker!');return}}}
  // Verschleiß
  {const WK={aus:0,normal:1,schnell:3}[TUv('wear','normal')]??1;if(WK&&!RC.free){const dist=Math.abs(vF)*dt,sl=st.slide||0;
    if(p.rwheel.present)p.rwheel.wear=(p.rwheel.wear||0)+WK*(dist/14000+sl*dt*.0012+(rearOn&&Fd>mu*m*G*.9?dt*.002:0));
    if(p.fwheel.present)p.fwheel.wear=(p.fwheel.wear||0)+WK*(dist/18000+(st.ws||0)*dt*.006+sl*dt*.0008);
    if(p.fbrake.present&&brakeIn>.03)p.fbrake.wear=(p.fbrake.wear||0)+WK*brakeIn*Math.max(0,Math.abs(vF))*dt/5000;
    for(const [q,nm] of [[p.rwheel,'Hinterreifen'],[p.fwheel,'Vorderreifen'],[p.fbrake,'Bremse']]){const w=q.wear||0;if(w>.7&&!q.warn7){q.warn7=1;A.toast(nm+' zu 70 % abgenutzt – bald tauschen!',1)}if(w>=1&&!q.warn10){q.warn10=1;A.toast(nm+' komplett runter! '+(nm=='Bremse'?'Kaum noch Bremskraft.':'Kaum noch Grip.')+' Ab in die Werkstatt.',1)}}
    st.wsave=(st.wsave||0)+dt;if(st.wsave>15){st.wsave=0;A.save()}}}
  // Gierrate (Fahrrad-Modell)
  const wf=st.wheelie>.04?.15:1,yr=-vF*Math.tan(st.steer)/L*wf;st.yaw+=yr*dt;
  // Seitenführung / Rutschen
  const nfx=Math.sin(st.yaw),nfz=Math.cos(st.yaw),nrx=-Math.cos(st.yaw),nrz=Math.sin(st.yaw);
  const vx=st.vx,vz=st.vz;vL=vx*nrx+vz*nrz;
  const fric=mu*G*dt*2.6;if(Math.abs(vL)>fric)vL-=Math.sign(vL)*fric;else vL=0;
  st.vx=nfx*vF+nrx*vL;st.vz=nfz*vF+nrz*vL;
  
  st.slide=Math.abs(vL);
  // Wheelie
  // Wheelie: echtes Kippmoment um das Hinterrad – Gas hebt, Schwerkraft & Bremse holen runter
  if(!lean){st.wheelie=Math.max(0,st.wheelie-dt*1.5);st.wv=0}else{const lc=.11,hc=.95,th=st.wheelie,tb=Math.atan(lc/hc);let acc=((Fd*(rearOn?(frontOn?s.kt/(s.kt+s.ktF):1):0)/m)*hc-brakeA*hc*1.6-G*(lc*Math.cos(th)-hc*Math.sin(th)))/1.05-st.wv*1.1;
   if(th<=0&&acc<=0){if(st.wv<-1.2)thud(.25);st.wheelie=0;st.wv=0}else{st.wv+=acc*dt;st.wheelie+=st.wv*dt;if(st.wheelie<0){st.wheelie=0;st.wv=0}}
   const wmax=tb+.42;if(st.wheelie>wmax){st.wheelie=wmax;if(st.wv>0)st.wv=0}}
  // Lean
  const lt=clamp(-Math.atan(vF*yr/G),-.75,.75);st.lean+=(lt-st.lean)*Math.min(1,dt*6);
  // Bodenkontakt
  const x1=st.x+st.vx*dt,z1=st.z+st.vz*dt,g1=surfH(x1,z1);const pred=st.y+st.vy*dt;
  if(pred>g1.h+.04&&st.vy>.6){st.grounded=false;st.trick={yaw:0,pitch:0,bar:0,whip:0,barOn:0,whipOn:0,air:0,list:[]};st.airPitch0=st.pitch}
  else{const ny=g1.h;st.vy=dt>0?(ny-st.y)/dt:0;st.vy=clamp(st.vy,-15,15);st.y=ny}
  st.x=x1;st.z=z1;
  if(jumpK&&!st.jumpHeld&&vF>1){st.grounded=false;st.vy=3.6+vF*.05;st.trick={yaw:0,pitch:0,bar:0,whip:0,barOn:0,whipOn:0,air:0,list:[]};st.airPitch0=st.pitch}
  st.jumpHeld=jumpK;
  const pf=surfH(st.x+fx*.5,st.z+fz*.5).h,pb=surfH(st.x-fx*.47,st.z-fz*.47).h;st.pitch+=(Math.atan2(pf-pb,L)-st.pitch)*Math.min(1,dt*14);
 }else{
  // Flug
  st.vy-=G*({mond:.3,schwer:2}[S.cf&&S.cf.grav]||1)*dt;st.x+=st.vx*dt;st.z+=st.vz*dt;st.y+=st.vy*dt;const dr=1-.02*dt;st.vx*=dr;st.vz*=dr;const tr=st.trick;tr.air+=dt;st.jumpHeld=jumpK;
  const aS=clamp(kIn+gp.steer,-1,1);if(aS)tr.yaw-=aS*7.5*dt;else tr.yaw+=(Math.round(tr.yaw/(Math.PI*2))*Math.PI*2-tr.yaw)*Math.min(1,dt*3)*(tr.air>.3?1:0);
  if(keys.bfl||(gpd&&gpd.buttons[5]&&gpd.buttons[5].pressed))tr.pitch-=5.5*dt;if(keys.ffl)tr.pitch+=5.5*dt;
  if(barK&&!tr.barOn&&tr.bar==0){tr.barOn=1}if(tr.barOn){tr.bar+=dt*Math.PI*2/.42;if(tr.bar>=Math.PI*2){tr.bar=0;tr.barOn=0;tr.list.push('Barspin')}}
  if(whipK&&!tr.whipOn&&tr.whip==0){tr.whipOn=1}if(tr.whipOn){tr.whip+=dt*Math.PI*2/.55;if(tr.whip>=Math.PI*2){tr.whip=0;tr.whipOn=0;tr.list.push('Tailwhip')}}
  st.wheelie=Math.max(0,st.wheelie-dt);st.wv=0;
  const g=surfH(st.x,st.z);
  if(st.y<=g.h){const yawE=Math.abs(wrapA(tr.yaw)),fakie=Math.abs(yawE-Math.PI)<.55,pe=Math.abs(wrapA(tr.pitch));
   const lim=[-8,-10.5,-11.5][p.rshock.present?p.rshock.variant:0]-(p.fshock.present?0:-2)+({weich:1.5,mittel:0,hart:-2}[A.cfg.tune.sr]||0)+({weich:.8,mittel:0,hart:-1}[A.cfg.tune.sf]||0);
   if(tr.barOn||tr.whipOn||(!fakie&&yawE>.6)||pe>.65)crash(tr.barOn?'Barspin nicht fertig!':tr.whipOn?'Tailwhip nicht fertig!':'Schief gelandet!');
   else if(st.vy<lim)crash('Federung durchgeschlagen!');
   else{const spins=Math.round(Math.abs(tr.yaw)/(Math.PI*2)),flips=Math.round(Math.abs(tr.pitch)/(Math.PI*2));const names=[...tr.list];
    if(spins)names.unshift((spins*360)+'');if(flips)names.unshift((tr.pitch<0?'Backflip':'Frontflip')+(flips>1?' ×'+flips:''));
    if(fakie)names.push('Fakie')
    const pts=Math.round((names.length*250+spins*300+flips*600+tr.air*120)*(1+names.length*.25));
    if(names.length||tr.air>.7){st.score+=pts;showTrick(names.length?names.join(' + '):'Airtime',`+${pts} · ${tr.air.toFixed(1)} s Luft`)}
    thud(Math.min(1,-st.vy/10));st.camShake=Math.min(.25,-st.vy*.02)}
   st.grounded=true;st.y=g.h;st.vy=0;tr.yaw=0;tr.pitch=0;tr.bar=0;tr.whip=0;tr.barOn=0;tr.whipOn=0}
 }
 // Energie & Temperatur
 if(RC.free){st.mT=st.cT=25;st.bat=1;A.batt=1}else{const P_el=Math.max(0,Ib)*s.V;st.used+=P_el*dt/3600;st.bat=Math.max(0,1-st.used/s.B.wh);A.batt=st.bat;
 const mo=s.Mo,coolV=1+Math.max(0,vF)*.05;st.mT+=(Math.pow(Iph/(s.cf?Math.max(mo.cont,s.cf.phase*.55):mo.cont),2)*.62*(1+s.fwA/40)-(st.mT-22)*.011*coolV)*dt*1.4;
 const cRef=s.cf?Math.max(60,s.cf.batt*.8):C.type=='vesc'?C.hwBatt*.55:C.battA*1.25;st.cT+=(Math.pow(Math.max(0,Ib)/cRef,2)*.7*(s.hwOver?4:1)*(s.battOver?1.3:1)-(st.cT-22)*.014)*dt*1.4;
 if(st.mT>170&&!p.motor.broken){p.motor.broken=true;A.save();showTrick('Motor durchgebrannt!','Wicklung verschmort – in der Werkstatt tauschen');}
 if(st.cT>(C.type=='vesc'?115:105)&&!p.controller.broken){p.controller.broken=true;A.save();showTrick('Controller abgeraucht!','MOSFETs durch – in der Werkstatt tauschen');}
 }A.temps={m:st.mT,c:st.cT};
 trailRec();raceUpdate(dt);collide();camCheck(dt);place(dt);hud(vF,Iph);camUpdate(dt);
 for(const c of cops)copUpdate(c,dt,T);npcUpdate(dt);fxStep(dt);
 if(st.wanted&&frame%600==0&&cops.length<2&&cops.some(c=>c.state=='chase')){const c=spawnCop((near(st.x,st.z)?.s.i??0)+(Math.random()<.5?120:NR-120));c.state='chase';st.wanted=2;showTrick('Verstärkung!','Zweiter Streifenwagen')}
 sounds(vF,Fd,surf,st.slide||0,drive);
 // Wheels & Display
 const w=vF/R_*dt;if(p.motor.spin){p.motor.spin.rotation.z-=w;if(p.rwheel.spin)p.rwheel.spin.rotation.z=p.motor.spin.rotation.z}const wsx=(st.ws||0)*58*dt;if(p.fwheel.spin)p.fwheel.spin.rotation.z-=w+wsx;if(p.fmotor.spin)p.fmotor.spin.rotation.z-=w+wsx;smokeStep(dt,surf);
 A.setSpeed(Math.max(0,vF));if(frame%5==0)A.drawScreen();
 const el=A.elecOn();const hon=el&&p.headlight.present&&A.cfg.tune.head!='aus';A.M.emitW.emissiveIntensity=hon?6:0;headL.intensity=hon?60:0;A.updateLED(T);A.M.emitR.emissiveIntensity=el&&p.taillight.present?(brakeIn>.03?8:3):0;A.M.emitRGB.emissiveIntensity=el?3:0;
 {const spd=Math.hypot(st.vx,st.vz),fx=A.cfg.tune.fx!=='aus';const kk=SFK();A.grade.uniforms.uSpeed.value=fx?clamp((spd-6)/(24/kk),0,1):0;{const wob={aus:0,leicht:.2,normal:1}[TUv('shake','aus')]??0;if(fx&&wob&&spd>10&&st.grounded)st.camShake=Math.max(st.camShake||0,Math.min(.04,(spd-10)*.0008*wob))}}
 sun.position.set(st.x+sunDir.x*120,st.y+sunDir.y*120,st.z+sunDir.z*120);sun.target.position.set(st.x,st.y,st.z);grassU.uCenter.value.set(st.x,st.z);grassU.uTime.value=T}
const headL=new THREE.SpotLight(0xfff0d8,0,40,.45,.5,1.6);headL.position.set(.42,.86,0);headL.target.position.set(6,0,0);
function place(dt){veh.position.set(st.x,st.y,st.z);veh.rotation.set(st.lean,st.yaw-Math.PI/2,st.pitch+(st.grounded?0:0));
 const tr=st.trick;if(!st.crash){tgp.rotation.set(0,tr.yaw,-tr.pitch)}
 const w=st.wheelie;A.ROOT.rotation.z=w;A.ROOT.position.set(-.47+.47*Math.cos(w),.47*Math.sin(w),0);rider.position.y=st.crash?rider.position.y:(tr.whipOn?Math.sin(tr.whip/2)*.28:0)+(tr.barOn?.05:0);
 if(!st.crash)rider.rotation.z=w*.6+(st.leanBack?.14:0);
 steerRig(-st.steer*1.4,tr.bar,tr.whip);
 {const sp=Math.hypot(st.vx,st.vz);let lt=0;for(const d of A.P){const l=LO[d.id]||0;if(!l||!P[d.id].present)continue;lt+=l;if(sp>1){const a=l*.004*Math.min(1,sp/10);P[d.id].group.position.x+=(Math.random()-.5)*a;P[d.id].group.position.y+=(Math.random()-.5)*a}}
  if(lt>0&&sp>2&&st.grounded){st.rattle=(st.rattle||0)-1/60;if(st.rattle<=0){A.clicks(1+Math.floor(Math.random()*2),.02,1200+Math.random()*2500,Math.min(.25,.06+lt*.05));st.rattle=Math.max(.06,.5-sp*.02)/(1+lt)}}}}
const camPos=V(),camLook=V();let camInit=false;
const SFK=()=>({normal:1,stark:1.8,extrem:2.6}[TUv('sfeel','stark')]||1.8);
window.__s5tp=(x,z,yaw)=>{st.x=x;st.z=z;st.yaw=yaw||0;st.y=surfH(x,z).h;st.vx=st.vz=st.vy=0;camInit=false};
function camUpdate(dt){const fx=Math.sin(st.yaw),fz=Math.cos(st.yaw),sp=Math.hypot(st.vx,st.vz),k=SFK();{const a=(sp-(st.lsp||0))/Math.max(dt,1e-3);st.lsp=sp;st.accS=lerp(st.accS||0,clamp(a,-12,12),Math.min(1,dt*3))}
 if(!st.orbit.drag){st.orbit.y*=1-Math.min(1,dt*1.2);st.orbit.p*=1-Math.min(1,dt*1.2)}
 const fp=st.cam==1&&!st.crash;for(const o of rider.children)if(o.userData.head)o.visible=!fp;
 if(fp){inner.updateMatrixWorld(true);const H=A.H()*A.ROOT.scale.y,eyeY=Math.max(1.5,H+.5),p=inner.localToWorld(V(-.03,eyeY,0)),fy=RC.fp.y,fq=RC.fp.p;
  if(st.camShake>0){p.y+=(Math.random()-.5)*st.camShake*.6;p.x+=(Math.random()-.5)*st.camShake*.3;st.camShake-=dt*.8}camera.position.copy(p);sky.position.copy(p);const tgt=inner.localToWorld(V(Math.cos(fq)*Math.cos(fy),eyeY+Math.sin(fq),-Math.cos(fq)*Math.sin(fy)));camera.up.set(0,1,0);camera.lookAt(tgt);
  camera.near=.03;camera.fov=lerp(camera.fov,Math.min(122,78+sp*.35*k+Math.max(0,st.accS)*.6*k),dt*4);camera.updateProjectionMatrix();return}
 if(camera.near!==.1){camera.near=.1;camera.updateProjectionMatrix()}
 const yaw=st.yaw+st.orbit.y+Math.PI,d=3.4+sp*.04-Math.min(.7,sp*.012*k)+Math.max(-.4,st.accS*.06*k),h=1.35-Math.min(.4,sp*.007*k)+st.orbit.p*2;const want=V(st.x+Math.sin(yaw)*d,st.y+h,st.z+Math.cos(yaw)*d);
 const gh=surfH(want.x,want.z).h+.4;if(want.y<gh)want.y=gh;
 if(!camInit){camPos.copy(want);camLook.set(st.x+fx*1.5,st.y+.75,st.z+fz*1.5);camInit=true}camPos.lerp(want,1-Math.exp(-dt*(st.grounded?6:3)));camera.position.copy(camPos);sky.position.copy(camera.position);
 if(st.camShake>0){camera.position.y+=(Math.random()-.5)*st.camShake;st.camShake-=dt*.8}
 camLook.lerp(V(st.x+fx*1.5,st.y+.75,st.z+fz*1.5),1-Math.exp(-dt*10));camera.lookAt(camLook);camera.fov=lerp(camera.fov,Math.min(112,58+sp*.45*k+Math.max(0,st.accS)*.7*k),dt*4);camera.updateProjectionMatrix()}
function hud(vF,Iph=0){const MPH=A.cfg.tune.unit=='mph',kmh=Math.max(0,Math.round(vF*(MPH?2.237:3.6)));ui.spd.textContent=kmh;if(frame%30==0)document.querySelector('#spd span').textContent=MPH?'mph':'km/h';
 if(frame%6==0){const gg=(n,v,max,u,col)=>`<div class="gg"><span>${n}</span><i><em style="width:${clamp(v/max*100,0,100)}%;background:${col}"></em></i><b>${Math.round(v)}${u}</b></div>`;
  const s=S,mc=st.mT>110?'var(--bad)':st.mT>80?'var(--warn)':'var(--ok)',cc=st.cT>90?'var(--bad)':st.cT>65?'var(--warn)':'var(--ok)';
  ui.g.innerHTML=(RC.free?'':gg('Akku',st.bat*100,100,'%',st.bat<.15?'var(--bad)':'var(--ok)')+gg('Motor',st.mT,170,'°',mc)+gg('Controller',st.cT,115,'°',cc))+gg('Leistung',Math.max(0,Iph*s.kt/R_*Math.max(vF,0)),Math.max(500,s.pw),'W','#ff6a13')+`<div class="gg"><span>Punkte</span><span></span><b>${st.score}</b></div>${fines?`<div class="gg"><span>Bußgelder</span><span></span><b>${fines} €</b></div>`:''}${st.wMode?'<div class="gg"><span>Wheelie</span><span style="color:#ff6a13">Modus AN</span><b></b></div>':''}<div class="gg"><span>Antrieb</span><span>${s.drive=='dual'?'Dual':s.drive=='front'?'Vorne':'Hinten'}</span><b></b></div><div class="gg"><span>Modus</span><span>${{sine:'Sinus',square:'Rechteck',foc:'VESC FOC',bldc:'VESC BLDC'}[s.wave]}</span><b></b></div>`;
  const ch=cops.filter(c=>c.state=='chase');ui.want.innerHTML=ch.length?`<b>${'★'.repeat(st.wanted||1)}</b><br>Polizei verfolgt dich${ch.some(c=>c.lost>0)?' · Abstand halten …':''}`:''}
 // Minimap
 const g=ui.mini,W=380;g.clearRect(0,0,W,W);g.save();g.beginPath();g.arc(W/2,W/2,W/2,0,7);g.clip();g.translate(W/2,W/2);g.rotate(st.yaw+Math.PI);g.scale(1.6,1.6);g.drawImage(mapC,-(st.x+HALF),-(st.z+HALF));
 for(const c of cams){g.fillStyle='#f2c200';g.fillRect(c.x-st.x-3,c.z-st.z-3,6,6)}for(const n of npcs){g.fillStyle=n.type=='car'?'#e8e8e8':'#ff9a50';g.fillRect(n.x-st.x-2,n.z-st.z-2,4,4)}for(const c of cops){if(!RC.police)continue;g.fillStyle=c.state=='chase'&&frame%20<10?'#ff3030':'#3a7bff';g.beginPath();g.arc(c.x-st.x,c.z-st.z,4,0,7);g.fill()}g.restore();
 g.fillStyle='#ff6a13';g.beginPath();g.moveTo(W/2,W/2-12);g.lineTo(W/2-8,W/2+9);g.lineTo(W/2+8,W/2+9);g.fill()}
function sounds(vF,Fd,surf,slide,drive){if(!AC)return;const t=AC.currentTime,sp=Math.abs(vF);
 if(!synth)synth=A.motorSynth();if(!wind)wind=noiseLoop('bandpass',700,.4);if(!roll)roll=noiseLoop('lowpass',300,.7);if(!skid)skid=noiseLoop('bandpass',1500,4);
 const ws=st.grounded?(st.ws||0):0;if(synth)synth.set(sp/(2*Math.PI*R_)*60+ws*1100*(1+.08*Math.sin(t*37)),Math.min(1.4,Fd/Math.max(150,S.phA*S.kt/R_)+ws*.5),S.wave,!!drive&&(sp>.2||st.thr>.05));
 // Wheelspin: Gummi quietscht (Straße) bzw. Dreck prasselt (offroad)
 if(!squeal)squeal=noiseLoop('bandpass',2600,9);if(!grit)grit=noiseLoop('highpass',2800,.7);const rdS=surf=='road'||surf=='sidewalk'||surf=='wood';
 if(squeal){squeal.g.gain.setTargetAtTime(rdS?Math.min(.2,ws*.2)*(.75+.25*Math.sin(t*26)):0,t,.03);squeal.f.frequency.setTargetAtTime(2300+ws*700+Math.sin(t*11)*180,t,.04)}
 if(grit){grit.g.gain.setTargetAtTime(!rdS?Math.min(.16,ws*.16)*(Math.random()*.6+.4):0,t,.02)}
 if(wind){wind.g.gain.setTargetAtTime(Math.min(.22,sp*sp*.00045*SFK()),t,.1);wind.f.frequency.setTargetAtTime(400+sp*40,t,.1)}
 if(roll){roll.g.gain.setTargetAtTime(st.grounded?Math.min(.2,sp*(surf=='road'?.006:surf=='wood'?.012:.022)):0,t,.05);roll.f.frequency.setTargetAtTime(surf=='road'?380:surf=='dirt'?900:600,t,.1)}
 if(skid){const rd=surf=='road'||surf=='sidewalk';skid.g.gain.setTargetAtTime(Math.max(st.grounded&&slide>1.2&&rd?Math.min(.12,slide*.03):0,st.grounded?(st.ws||0)*(rd?.15:.05):0),t,.05);if(skid.f)skid.f.frequency.setTargetAtTime(rd?1500+(st.ws||0)*900:700,t,.1)}}

// ================= Ein-/Austritt =================
function enter(){A.applyDamage();setTimeout(()=>{looseCalc();const l=A.P.filter(d=>(LO[d.id]||0)>0&&P[d.id].present).map(d=>d.name);if(l.length)A.toast('Achtung, nicht festgeschraubt: '+l.slice(0,4).join(', ')+(l.length>4?' …':'')+' – kann klappern, wackeln oder abfallen!',1)},800);RC=A.cfg.ride;modeBtns();if(!A.isOn())A.setPower(true);S=A.spec();for(const d of A.P)for(const F of P[d.id].fasteners)if(F.state=='in'&&P[d.id].present)P[d.id].group.attach(F.obj);inner.add(A.ROOT);A.ROOT.position.set(0,0,0);A.ROOT.rotation.set(0,0,0);REAR=A.P.map(d=>d.id).filter(id=>!FRONT.includes(id)&&!BAR.includes(id));
 A.ROOT.add(headL,headL.target);buildRider();st.used=0;st.bat=1;st.mT=25;st.cT=25;camInit=false;
 if(!st.started){spawnAt(spawnS);st.started=1}else spawnAt(near(st.x,st.z)?.s||spawnS);
 A.toast(S.vmax*3.6>20.5?'Achtung: dein Roller fährt über 20 km/h – die Polizei kontrolliert!':'Los geht\'s! W = Gas, A/D = Lenken, Leertaste = Sprung.');
 if(!A.ctrlOn())A.toast('Hinweis: Roller ist aus oder ohne Akku/Controller – oben in der Werkstatt „Einschalten“. Schieben geht trotzdem.',1)}
return {scene,camera,enter,update}}
