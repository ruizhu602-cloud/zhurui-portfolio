// Revolve a radial cross-section around the cup's vertical axis.
// Duplicate rim rings give the flared lid, snap bead and recessed top their own normals.
const cupProfile = [
  [0,-.99,0],[.425,-.99,0],[.438,-.976,0],[.605,.77,0],[.607,.789,0],
  [.607,.789,1],[.638,.79,1],[.654,.799,1],[.657,.810,1],[.65,.823,1],
  [.632,.829,1],[.635,.845,1],[.648,.852,1],[.646,.872,1],[.632,.881,1],
  [.605,.885,1],[.589,.908,1],[.579,1.025,1],[.569,1.04,1],[.543,1.044,1],
  [.526,1.033,1],[.522,1.018,1],[.485,1.006,1],[0,1.006,1]
];
function buildCupSurface() {
  const data = [];
  const segments = 96;
  for (let j = 0; j < cupProfile.length - 1; j++) {
    const a = cupProfile[j], b = cupProfile[j + 1];
    if (a[2] !== b[2]) continue;
    const dr = b[0]-a[0], dy = b[1]-a[1], length = Math.hypot(dr,dy);
    function vertex(ring, i) {
      const angle = 2*Math.PI*i/segments, x = Math.sin(angle), z = Math.cos(angle);
      data.push(ring[0]*x,ring[1],ring[0]*z,x*dy/length,-dr/length,z*dy/length,
        i/segments,1-(ring[1]+.99)/1.78,ring[2]);
    }
    for(let i=0;i<segments;i++){
      vertex(a,i);vertex(a,i+1);vertex(b,i);vertex(b,i);vertex(a,i+1);vertex(b,i+1);
    }
  }
  return new Float32Array(data);
}
const cupSurface = buildCupSurface();
const cupVertex = `
attribute vec3 point,normal;
attribute vec2 uv;
attribute float lid;
uniform float angle,tilt,aspect;
varying vec2 wrapUV;
varying vec3 surfaceNormal,localPoint;
varying float material;
void main(){
  float c=cos(angle),s=sin(angle);
  mat3 turn=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
  mat3 elevate=mat3(1.,0.,0., 0.,.989,.148, 0.,-.148,.989);
  float t=cos(tilt),u=sin(tilt);
  mat3 pose=mat3(t,u,0., -u,t,0., 0.,0.,1.)*elevate*turn;
  vec3 p=pose*point;
  float fit=.87*min(1.,aspect/0.85);
  gl_Position=vec4(p.x*fit/aspect,p.y*fit,-p.z*.2,1.-p.z*.045);
  surfaceNormal=pose*normal;wrapUV=uv;material=lid;localPoint=point;
}`;
const cupFragment = `
precision mediump float;
varying vec2 wrapUV;
varying vec3 surfaceNormal,localPoint;
varying float material;
uniform sampler2D artwork;
void main(){
  vec3 n=normalize(surfaceNormal),light=normalize(vec3(-.55,.65,.82));
  float diffuse=max(dot(n,light),0.);
  vec3 color=texture2D(artwork,wrapUV).rgb*(.78+.22*diffuse);
  if(material>.5){
    float gloss=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),30.);
    color=vec3(.085,.080,.075)*(.68+diffuse)+vec3(.29)*gloss;
    if(localPoint.y>1.004 && length((localPoint.xz-vec2(0.,.40))/vec2(.096,.026))<1.)
      color=vec3(.022);
  }
  gl_FragColor=vec4(color,1.);
}`;
function createCupModel(figure, tilted) {
  const poster=figure.querySelector('img');
  const id=poster.src.match(/cup-view-(\d+)/)[1];
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true});
  if(!gl) return null;
  const program=gl.createProgram();
  for(const [kind,code] of [[gl.VERTEX_SHADER,cupVertex],[gl.FRAGMENT_SHADER,cupFragment]]){
    const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,cupSurface,gl.STATIC_DRAW);
  for(const [name,size,offset] of [['point',3,0],['normal',3,3],['uv',2,6],['lid',1,8]]){
    const location=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,36,offset*4);
  }
  gl.enable(gl.DEPTH_TEST);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
  if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
    Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const angle=gl.getUniformLocation(program,'angle'),aspect=gl.getUniformLocation(program,'aspect');
  gl.uniform1f(gl.getUniformLocation(program,'tilt'),tilted ? 0.29 : 0);
  let ready=false,rotation=0;
  figure.setAttribute('aria-label',poster.alt);
  figure.append(canvas);
  function draw(value=rotation){
    rotation=value;
    if(!ready)return;
    const ratio=Math.min(3,Math.max(1.5,devicePixelRatio||1));
    const w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(angle,rotation);gl.uniform1f(aspect,w/h);
    gl.drawArrays(gl.TRIANGLES,0,cupSurface.length/9);
  }
  const art=new Image();
  art.onload=()=>{
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,art);gl.generateMipmap(gl.TEXTURE_2D);
    ready=true;draw();figure.classList.add('model-ready');
  };
  art.src=id==='1' ? 'assets/cup-print-1-seamless.png' : 'assets/cup-print-'+id+'.png';
  canvas.addEventListener('webglcontextlost',()=>{ready=false;figure.classList.remove('model-ready');});
  new ResizeObserver(()=>draw()).observe(canvas);
  return draw;
}
document.querySelectorAll('.cup-track').forEach((track,row)=>{
  const cards=Array.from(track.children);
  const models=[];
  const caption=document.createElement('p');
  caption.className='active-cup';caption.setAttribute('aria-live','polite');
  track.after(caption);
  let selected=-1,drag=null,timer,frame,visible=false;
  function target(i){return cards[i].offsetLeft+(cards[i].offsetWidth-track.clientWidth)/2;}
  function nearest(){return cards.reduce((best,_,i)=>Math.abs(target(i)-track.scrollLeft)<Math.abs(target(best)-track.scrollLeft)?i:best,0);}
  // Keep the selected cup in the second visual slot, with a neighbour on each side.
  function centerLoop(index){
    cards.forEach((card,i)=>{card.style.order=(i-index+1+cards.length)%cards.length;});
    track.scrollLeft=target(index);
  }
  centerLoop(0);
  function settle(){
    if(drag || !visible)return;
    const next=nearest();
    centerLoop(next);
    if(next===selected)return;
    cancelAnimationFrame(frame);
    models[selected]?.(0);
    selected=next;
    caption.textContent=cards[next].querySelector('img').alt.split('，').pop();
    if(lessMotion.matches || !models[next])return;
    const start=performance.now();
    function spin(now){
      const t=Math.min(1,(now-start)/1600);
      models[next](Math.PI*2*t*t*(3-2*t));
      if(t<1)frame=requestAnimationFrame(spin);
    }
    frame=requestAnimationFrame(spin);
  }
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible){
      if(!models.length)cards.forEach(card=>models.push(createCupModel(card,row===0)));
      settle();
    }else{cancelAnimationFrame(frame);models[selected]?.(0);selected=-1;}
  }).observe(track);
  new ResizeObserver(() => {
    if (!drag) centerLoop(selected < 0 ? 0 : selected);
  }).observe(track);
  lessMotion.addEventListener('change', () => {
    if (lessMotion.matches) {
      cancelAnimationFrame(frame);
      models[selected]?.(0);
    }
  });
  function schedule(){clearTimeout(timer);timer=setTimeout(settle,140);}
  track.addEventListener('scroll',schedule,{passive:true});
  track.addEventListener('scrollend',settle);
  track.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0)return;
    drag={x:e.clientX,left:track.scrollLeft};track.classList.add('is-dragging');track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointermove',e=>{if(drag)track.scrollLeft=drag.left+drag.x-e.clientX;});
  track.addEventListener('lostpointercapture',()=>{
    if(!drag)return;
    const i=nearest();drag=null;track.classList.remove('is-dragging');
    track.scrollTo({left:target(i),behavior:lessMotion.matches?'auto':'smooth'});schedule();
  });
  track.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();const i=(nearest()+(e.key==='ArrowRight'?1:-1)+cards.length)%cards.length;
    track.scrollTo({left:target(i),behavior:lessMotion.matches?'auto':'smooth'});
  });
});
