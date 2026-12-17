const cfg={"brand": "IMS", "project": "Visita virtual", "name": "Salón · Comedor · Cocina", "image": "interior.jpg", "yaw": -13, "pitch": -6, "hfov": 100, "min": 35, "max": 110, "maxPitch": 90, "speed": 4, "inertia": 0.91, "auto": false, "hideAfter": 6500, "views": [["Salón", 98, -13], ["Comedor", -81, -19], ["Cocina", -13, -6], ["Terraza", 165, -6]], "scenes": [{"label": "Zona de día", "file": "interior.jpg", "views": [["Salón", 98, -13], ["Comedor", -81, -19], ["Cocina", -13, -6], ["Terraza", 165, -6]], "yaw": -13, "pitch": -6, "point": [0.85, 1.25, -1.7], "src": "img/0.webp", "thumb": "img/m0.webp"}, {"label": "Salón", "file": "1.jpg", "views": [["Salón", -32, -14], ["Comedor", -72, -10], ["Porche", -139, -6]], "yaw": -32, "pitch": -14, "point": [-0.55, 1.25, -3.45], "src": "img/1.webp", "thumb": "img/m1.webp"}, {"label": "Escalera", "file": "2.jpg", "views": [["Subida", 1, -5], ["Comedor", -124, -12], ["Salón", 157, -12]], "yaw": 1, "pitch": -5, "point": [0.32, 1.25, 0.25], "src": "img/2.webp", "thumb": "img/m2.webp"}, {"label": "Rellano", "file": "3.jpg", "views": [["Rellano", 164, -13], ["Puertas", 93, -10]], "yaw": 164, "pitch": -13, "point": [0.38, 4.2, 6.6], "src": "img/3.webp", "thumb": "img/m3.webp"}, {"label": "Pasillo", "file": "0.jpg", "views": [["Pasillo", 0, -6], ["Terraza", 178, -5]], "yaw": 0, "pitch": -6, "point": [-0.58, 4.2, -0.25], "src": "img/4.webp", "thumb": "img/m4.webp"}, {"label": "Sala acristalada", "file": "4.jpg", "views": [["Mampara", 6, -8], ["Butacas", 42, -26], ["Ventana", -104, -10]], "yaw": 6, "pitch": -8, "point": [2.5, 4.2, 0.1], "src": "img/5.webp", "thumb": "img/m5.webp"}, {"label": "Sala con sofá", "file": "5.jpg", "views": [["Sofá", 165, -14], ["Ventana", -17, -8], ["Puerta", 84, -10]], "yaw": 165, "pitch": -14, "point": [2.65, 4.2, 5.25], "src": "img/6.webp", "thumb": "img/m6.webp"}]};
function engine(canvas,image){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
 if(!gl) throw Error('WebGL 2');
 const prog=gl.createProgram();
 function shader(type,src){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,'#version 300 es\n'+src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh);gl.deleteShader(sh)
 }
 shader(gl.VERTEX_SHADER,`out vec2 uv;
 void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 uv=p;gl_Position=vec4(p,0.,1.);}`);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 in vec2 uv;out vec4 color;
 uniform sampler2D pano;
 uniform vec4 view;
 void main(){
 vec3 d=normalize(vec3(uv*view.zw,1.));
 float c=cos(view.y),s=sin(view.y);
 vec2 yz=mat2(c,-s,s,c)*d.yz;
 float yaw=atan(d.x,yz.y)+view.x;
 vec2 st=vec2(.5+yaw/6.28318530718,.5-asin(clamp(yz.x,-1.,1.))/3.14159265359);
 vec2 dx=dFdx(st),dy=dFdy(st);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 color=textureGrad(pano,st,dx,dy);
 }`);
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const loc=gl.getUniformLocation(prog,'view'),T=gl.TEXTURE_2D;
 gl.bindTexture(T,gl.createTexture());
 gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.REPEAT);
 gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 function upload(image){
 let source=image;
 const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),(navigator.deviceMemory||4)<4?4096:8192);
 if(image.naturalWidth>limit){
 source=document.createElement('canvas');source.width=limit;source.height=limit/2;
 source.getContext('2d').drawImage(image,0,0,limit,limit/2)
 }
 gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
 gl.generateMipmap(T);
 if(gl.getError())throw Error('Textura');
 }
 upload(image);
 function draw(yaw,pitch,fov){
 if(!canvas.clientWidth)return;const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio,2,Math.sqrt(3000000/(w*h)));
 if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
 canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);gl.viewport(0,0,canvas.width,canvas.height)}
 const rad=Math.PI/180,t=Math.tan(fov*rad/2)*Math.min(1,w/h*1.22);
 gl.uniform4f(loc,yaw*rad,pitch*rad,t,t*h/w);
 gl.drawArrays(gl.TRIANGLES,0,3)
 }
 draw.upload=upload;return draw
}

'use strict';
const $=q=>document.querySelector(q),canvas=$('canvas'),photo=$('img'),body=document.body,dialog=$('dialog');
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),clamp=(x,l,h)=>Math.max(l,Math.min(x,h)),wrap=x=>((x+180)%360+360)%360-180;
let {yaw:y,pitch:p,hfov:f}=cfg,draw,frame=0,last=0,auto=cfg.auto&&!reduced.matches,target,vx=0,vy=0,timer,sensor=false,origin;
$('b').textContent=cfg.brand;$('small').textContent=cfg.project;document.title=cfg.brand+' 360° · '+cfg.name;
function icon(id,title,path,action){
 const el=$('#'+id);el.title=title;el.setAttribute('aria-label',title);
 el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
 el.onclick=action
}
function wake(){
 body.classList.remove('idle');clearTimeout(timer);
 if(cfg.hideAfter)timer=setTimeout(()=>{if(!gallery.open&&!dialog.open&&!auto)body.classList.add('idle')},cfg.hideAfter)
}
for(const type of ['pointermove','pointerdown','keydown','wheel','focusin'])addEventListener(type,wake);
function hideHint(){if(!draw)return;$('aside').classList.add('gone')}
function play(state){
 auto=state;
 icon('play',auto?'Pausar giro':'Giro automático',auto?'M8 5V19M16 5V19':'M6 4L19 12 6 20Z',()=>{let next=!auto;stop();play(next);render()});
 $('#play').setAttribute('aria-pressed',String(auto))
}
function stop(){
 hideHint();if(auto)play(false);target=null;vx=vy=0;if(sensor)gyroOff()
}
function go(Y,P,F=cfg.hfov){
 stop();target=[y+wrap(Y-y),P,clamp(F,cfg.min,cfg.max)];render()
}
let views;function mountViews(){$("nav").replaceChildren();views=cfg.views.map(([name,Y,P])=>{
 const el=document.createElement('button');el.textContent=name;el.onclick=()=>go(Y,P);$('nav').append(el);return el
});
}
mountViews();
function render(){if(!frame&&draw)frame=requestAnimationFrame(tick)}
function tick(t){
 frame=0;const dt=clamp(t-last,1,40);last=t;
 if(target){
 const a=reduced.matches?1:1-Math.exp(-dt/105);
 y+=(target[0]-y)*a;p+=(target[1]-p)*a;f+=(target[2]-f)*a;
 if(Math.abs(target[0]-y)+Math.abs(target[1]-p)+Math.abs(target[2]-f)<.08){[y,p,f]=target;target=null}
 }else if(auto)y+=cfg.speed*dt/1000;
 else if(!points.size){
 y+=vx*dt;p+=vy*dt;const k=cfg.inertia**(dt/16);vx*=k;vy*=k;
 if(Math.abs(vx)+Math.abs(vy)<.001)vx=vy=0
 }
 p=clamp(p,-cfg.maxPitch,cfg.maxPitch);
 if(!target)y=wrap(y);
 draw(y,p,f);
 const angle=Math.round((y%360+360)%360)%360;
 $('#needle').setAttribute('transform','rotate('+angle+' 16 16)');$('#bearing span').textContent=angle+'°';
 let active=-1,min=40;
 cfg.views.forEach((v,i)=>{let d=Math.abs(wrap(y-v[1]));if(d<min){active=i;min=d}});
 views.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===active)));
 $('strong').textContent=active<0?'Interior':cfg.views[active][0];
 if(target||auto||(!points.size&&(vx||vy)))render()
}
const points=new Map();
const dist=()=>{let [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
let lastDrag=0;
canvas.onpointerdown=e=>{
 if(e.button!==0)return;stop();canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);lastDrag=e.timeStamp
};
canvas.onpointermove=e=>{
 const prev=points.get(e.pointerId);if(!prev)return;
 if(points.size===2){
 const d=dist();points.set(e.pointerId,e);f=clamp(f*d/Math.max(1,dist()),cfg.min,cfg.max);vx=vy=0
 }else{
 const scale=f/Math.max(innerWidth,innerHeight/1.22),dt=Math.max(12,e.timeStamp-lastDrag);
 const dx=(prev.x-e.x)*scale,dy=(e.y-prev.y)*scale;
 y+=dx;p+=dy;vx=clamp(dx/dt,-.35,.35);vy=clamp(dy/dt,-.25,.25);points.set(e.pointerId,e)
 }
 lastDrag=e.timeStamp;render()
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
 if(!points.delete(e.pointerId))return;
 if(reduced.matches||e.timeStamp-lastDrag>70||e.type==='pointercancel')vx=vy=0;render()
};
function zoom(amount){go(y,p,(target?.[2]??f)+amount)}
canvas.onwheel=e=>{e.preventDefault();zoom(clamp(e.deltaY*(e.deltaMode?3:.11),-12,12))};
const home=()=>go(scenes[current].yaw,scenes[current].pitch);
icon('home','Restablecer vista','M4 10A8 8 0 1 1 6 18M4 4V10H10',home);
icon('plus','Acercar','M5 12H19M12 5V19',()=>zoom(-10));
icon('out','Alejar','M5 12H19',()=>zoom(10));
icon('help','Cómo navegar','M12 21A9 9 0 1 0 12 3A9 9 0 1 0 12 21M12 11V16M12 7V7.5',()=>{if(!sensor)stop();dialog.showModal()});
icon('closeHelp','Cerrar ayuda','M6 6L18 18M6 18L18 6',()=>dialog.close());
dialog.onclose=wake;
function fullscreen(){
 const on=!!document.fullscreenElement;
 icon('full',on?'Salir de pantalla completa':'Pantalla completa',on?'M3 9H9V3M21 9H15V3M3 15H9V21M21 15H15V21':'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15',async()=>{
 try{await(on?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{$('#full').hidden=true}
 })
}
fullscreen();$('#full').hidden=!document.fullscreenEnabled;document.onfullscreenchange=fullscreen;
onkeydown=e=>{
 if(body.classList.contains("modelMode")||gallery.open||dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
 const actions={ArrowLeft:()=>go(y-12,p,f),ArrowRight:()=>go(y+12,p,f),ArrowUp:()=>go(y,Math.min(cfg.maxPitch,p+9),f),ArrowDown:()=>go(y,Math.max(-cfg.maxPitch,p-9),f),Home:home,'+':()=>zoom(-10),'=':()=>zoom(-10),'-':()=>zoom(10)};
 if(e.key===' '&&e.target.tagName!=='BUTTON')$('#play').click();
 if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
};
const gyro=$('#gyro');
gyro.hidden=!(window.isSecureContext&&window.DeviceOrientationEvent&&navigator.maxTouchPoints);
function gyroOff(){sensor=false;origin=null;removeEventListener('deviceorientation',orient);gyro.textContent='Activar giroscopio'}
function orient(e){
 if(e.alpha==null||e.beta==null||e.gamma==null)return;
 const r=Math.PI/180,a=e.alpha*r,b=e.beta*r,g=e.gamma*r;
 const az=Math.atan2(-Math.cos(a)*Math.sin(g)-Math.sin(a)*Math.sin(b)*Math.cos(g),-Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g))/r;
 const tilt=Math.asin(-Math.cos(b)*Math.cos(g))/r;
 if(!origin)origin=[az-y,tilt-p];y=az-origin[0];p=tilt-origin[1];render()
}
gyro.onclick=async()=>{
 if(sensor){gyroOff();return}
 try{
 if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error();
 stop();sensor=true;gyro.textContent='Desactivar giroscopio';addEventListener('deviceorientation',orient);dialog.close();
 setTimeout(()=>{if(sensor&&!origin){gyroOff();$('dialog div').textContent='Sin datos del sensor.';dialog.showModal()}},2500)
 }catch{$('dialog div').textContent='No hay permiso para acceder al sensor.'}
};
function fallback(){stop();
 body.classList.remove('ready');body.classList.add('failed');$('aside').className='';$('aside').textContent=photo.naturalWidth?'Vista plana · El modo 360° necesita WebGL 2.':'No se pudo abrir la imagen.'
}
async function start(){
 try{await photo.decode();draw=engine(canvas,photo);body.classList.remove('failed');body.classList.add('ready');render();wake();setTimeout(hideHint,4100)}
 catch(err){console.warn(err);fallback()}
}
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;draw=null;fallback()});
canvas.addEventListener("webglcontextrestored",start);
onresize=render;play(auto);start();




let current=0,busy=false;
const gallery=$('#gallery'),scenes=cfg.scenes;
function updateScene(){
 const s=scenes[current];
 $('#pick').textContent='▦  '+String(current+1).padStart(2,'0')+' / '+String(scenes.length).padStart(2,'0')+'  ·  '+s.label;
 $('#pick').setAttribute('aria-label','Ver panorámicas. Actual '+s.label);
 photo.alt='Panorámica de '+s.label;
 document.title='IMS 360° · '+s.label;
 gallery.querySelectorAll('#grid button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===current)));
}
async function selectScene(index){
 if(busy)return;
 gallery.close();wake();stop();
 if(index===current){home();return}
 busy=true;
 const s=scenes[index],next=new Image();
 try{
 next.src=s.src;await next.decode();
 if(!reduced.matches&&draw)await canvas.animate([{opacity:1},{opacity:0}],{duration:210,fill:'forwards'}).finished;
 stop();photo.src=s.src;
 if(draw)draw.upload(next);
 current=index;y=s.yaw;p=s.pitch;f=cfg.hfov;
 cfg.views=s.views;mountViews();updateScene();
 if(draw)draw(y,p,f);
 canvas.getAnimations().forEach(a=>a.cancel());
 if(draw&&!reduced.matches)canvas.animate([{opacity:0},{opacity:1}],{duration:270});
 render()
 }catch(err){canvas.getAnimations().forEach(a=>a.cancel());console.warn(err);$('#pick').textContent='Error · Elegir otra vista'}
 finally{busy=false}
}
scenes[0].src=photo.src;
scenes.forEach((s,i)=>{
 const b=document.createElement('button'),thumb=document.createElement('span');
 thumb.style.backgroundImage='url('+s.thumb+')';b.append(thumb, (i+1)+' · '+s.label);
 b.onclick=()=>selectScene(i);$('#grid').append(b)
});
icon('prev','Panorámica anterior','M15 5L8 12 15 19',()=>selectScene((current+scenes.length-1)%scenes.length));
icon('next','Panorámica siguiente','M9 5L16 12 9 19',()=>selectScene((current+1)%scenes.length));
icon('closeGallery','Cerrar panorámicas','M6 6L18 18M6 18L18 6',()=>gallery.close());
$('#pick').onclick=()=>{stop();gallery.showModal();$('#grid button[aria-pressed=true]').focus()};
gallery.onclose=wake;updateScene();

;(()=>{const back=document.getElementById('return'),cerrar=()=>parent.postMessage({ims:'cerrar'},location.origin);
back.onclick=cerrar;
addEventListener('keydown',e=>{if(e.code==='Escape'&&!document.querySelector('dialog[open]'))cerrar()});
addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.ims==='escena')selectScene(e.data.i)});
const q=new URLSearchParams(location.search).get('escena');if(q!==null&&+q>0&&+q<scenes.length)selectScene(+q)})();
