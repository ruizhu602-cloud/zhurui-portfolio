(() => {
  let meshRequest;
  function loadMesh(){
    return meshRequest ||= fetch('assets/solo-pouch-mesh.bin').then(async response=>{
      if(!response.ok)throw Error('Pouch mesh unavailable');
      const bytes=await response.arrayBuffer(),header=new DataView(bytes);
      const count=header.getUint32(0,true),indexCount=header.getUint32(4,true);
      return {vertices:new Float32Array(bytes,8,count*9),indices:new Uint16Array(bytes,8+count*36,indexCount)};
    });
  }
  const footContour=[[-0.6045, -1.0082, -0.1382], [-0.6045, -1.0082, 0.124], [-0.5989, -1.0084, -0.1756], [-0.5989, -1.0084, 0.1615], [-0.5966, -1.0084, -0.1845], [-0.5966, -1.0084, 0.1704], [-0.5936, -1.007, -0.1903], [-0.5936, -1.007, 0.1767], [-0.5854, -1.0094, -0.1941], [-0.5044, -1.0155, 0.2352], [-0.4771, -1.0175, 0.2461], [-0.4362, -1.0201, -0.2607], [-0.1636, -1.0282, -0.3012], [-0.15, -1.0283, 0.3059], [0.0682, -1.0286, 0.3081], [0.1091, -1.0285, -0.3078], [0.3953, -1.0223, 0.2717], [0.4226, -1.0209, 0.264], [0.4499, -1.0193, -0.2556], [0.4635, -1.0184, -0.2516], [0.5854, -1.0094, 0.1971], [0.5936, -1.007, -0.1827], [0.5936, -1.007, 0.1917], [0.5966, -1.0084, -0.1766], [0.5966, -1.0084, 0.1853], [0.6008, -1.0083, -0.1579], [0.6008, -1.0083, 0.1666], [0.6053, -1.0082, -0.1102]];
  const vs=`
    attribute vec3 pos,norm; attribute vec2 uv; attribute float side;
    uniform vec2 angles; uniform float aspect;
    varying highp vec2 tex; varying mediump vec3 normal; varying mediump float face;
    void main(){
      float c=cos(angles.x),s=sin(angles.x),h=cos(angles.y),k=sin(angles.y);
      mat3 rot=mat3(1.,0.,0.,0.,h,k,0.,-k,h)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
      vec3 p=rot*pos; float scale=.85*min(1.,aspect/.69);
      gl_Position=vec4(p.x*scale/aspect,p.y*scale,-p.z*.23,1.-p.z*.09);
      normal=rot*norm;tex=uv;face=side;
    }`;
  const fs=`
    precision mediump float;
    uniform sampler2D front,back;
    varying highp vec2 tex; varying mediump vec3 normal; varying mediump float face;
    void main(){
      vec3 paper=vec3(.92,.86,.76);
      if(face>.5 && face<1.5)paper=texture2D(front,tex).rgb;
      if(face<-.5)paper=texture2D(back,tex).rgb;
      if(face>1.5){
        float rim=min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y));
        float seam=exp(-pow(abs(tex.y-.5)/.016,2.));
        float weld=1.-smoothstep(.014,.028,rim);
        paper*=1.-.10*seam-.08*weld;
      }
      vec3 n=normalize(normal),l=normalize(vec3(-.52,.67,.9));
      float light=max(0.,dot(n,l));
      gl_FragColor=vec4(paper*(.62+.38*light)+paper*.026*pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),24.),1.);
    }`;
  const inspection=document.createElement('dialog');
  inspection.className='pouch-inspection';
  inspection.setAttribute('aria-label','包装放大观察');
  const close=document.createElement('button');
  close.type='button';close.textContent='关闭';
  inspection.append(close);document.body.append(inspection);
  let inspected=null,anchor=null,returnFocus=null,posterSource=null;
  function inspect(box,trigger=box){
    if(inspection.open)return;
    returnFocus=trigger;
    const poster=box.querySelector('img');
    posterSource=poster.getAttribute('src');
    if(!box.classList.contains('ready'))poster.src='assets/solo-'+box.dataset.color+'-front-master.webp';
    anchor=document.createComment('pouch position');box.before(anchor);
    inspected=box;inspection.append(box);inspection.showModal();
    document.documentElement.classList.add('inspecting-pouch');
    box.focus({preventScroll:true});
  }
  close.onclick=()=>inspection.close();
  inspection.onclose=()=>{
    if(!inspected)return;
    anchor.replaceWith(inspected);
    inspected.querySelector('img').setAttribute('src',posterSource);
    document.documentElement.classList.remove('inspecting-pouch');
    returnFocus.focus({preventScroll:true});inspected=null;anchor=null;returnFocus=null;posterSource=null;
  };
  function enableInspect(box){
    box.setAttribute('aria-keyshortcuts','Enter');
    box.addEventListener('dblclick',e=>{e.preventDefault();inspect(box);});
    box.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();inspect(box);}});
    let previous=null,down=null;
    box.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'&&e.isPrimary)down=[e.clientX,e.clientY,performance.now()];
    });
    box.addEventListener('pointercancel',()=>{down=null;previous=null;});
    box.addEventListener('pointerup',e=>{
      if(!down||e.pointerType!=='touch')return;
      const now=performance.now(),x=e.clientX,y=e.clientY;
      const tap=now-down[2]<320&&Math.hypot(x-down[0],y-down[1])<10;
      down=null;
      if(tap&&previous&&now-previous[2]<360&&Math.hypot(x-previous[0],y-previous[1])<22){
        previous=null;inspect(box);
      }else previous=tap?[x,y,now]:null;
    });
  }
  function showStatic(box){
    box.classList.remove('ready');
    const canvas=box.querySelector('canvas');
    if(canvas)canvas.hidden=true;
    box.setAttribute('aria-label',(box.dataset.color==='teal'?'青绿款':'棕色款')+'包装平面稿，按 Enter 放大查看');
    if(inspected===box)box.querySelector('img').src='assets/solo-'+box.dataset.color+'-front-master.webp';
  }
  async function mount(box) {
    const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
    if(!gl){showStatic(box);return;}
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){showStatic(box);return;}
    gl.useProgram(program);
    const mesh=await loadMesh();
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    for(const [name,size,offset] of [['pos',3,0],['uv',2,3],['norm',3,5],['side',1,8]]){
      const i=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,offset*4);
    }
    const sides=['front','back'];
    const images=await Promise.all(sides.map(async side=>{
      const image=new Image();image.src='assets/solo-'+box.dataset.color+'-'+side+'-master.webp';await image.decode();return image;
    }));
    const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
    const limit=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    images.forEach((image,index)=>{
      const print=document.createElement('canvas');
      const power=size=>Math.min(limit,2**Math.ceil(Math.log2(size)));
      print.width=Math.min(2048,power(image.naturalWidth));print.height=power(image.naturalHeight);
      const ctx=print.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,print.width,print.height);
      gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,print);
      gl.generateMipmap(gl.TEXTURE_2D);
      if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.uniform1i(gl.getUniformLocation(program,sides[index]),index);
    });
    const aspect=gl.getUniformLocation(program,'aspect'),angles=gl.getUniformLocation(program,'angles');
    let yaw=box.dataset.color==='teal'?-.40:.40,pitch=-.075,drag;
    box.append(canvas);gl.enable(gl.DEPTH_TEST);
    function draw(){
      const dpr=Math.min(3,Math.max(inspected===box?2:1.5,devicePixelRatio),4096/Math.max(1,box.clientWidth,box.clientHeight));
      const w=Math.max(1,Math.round(box.clientWidth*dpr)),h=Math.max(1,Math.round(box.clientHeight*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      // Project the standing edge into the same view as the model.
      const scale=.85*Math.min(1,w/h/.69),cx=Math.cos(yaw),sx=Math.sin(yaw);
      const cp=Math.cos(pitch),sp=Math.sin(pitch);
      let bottom=-Infinity,left=Infinity,right=-Infinity;
      for(const [x,y,z] of footContour){
        const depth=-sx*x+cx*z;
        const camera=1-(sp*y+cp*depth)*.09;
        const px=50+50*scale*(cx*x+sx*z)/(w/h*camera);
        const py=50-50*scale*(cp*y-sp*depth)/camera;
        bottom=Math.max(bottom,py);left=Math.min(left,px);right=Math.max(right,px);
      }
      box.style.setProperty('--foot-y',bottom+'%');
      box.style.setProperty('--foot-x',(left+right)/2+'%');
      box.style.setProperty('--foot-width',(right-left)+'%');
      box.style.setProperty('--foot-opacity',Math.max(.08,1-1.2*Math.abs(pitch)));
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(aspect,w/h);gl.uniform2f(angles,yaw,pitch);gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
    }
    draw();box.classList.add('ready');new ResizeObserver(draw).observe(box);
    box.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};box.setPointerCapture(e.pointerId);};
    box.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      yaw=drag.yaw+(e.clientX-drag.x)*Math.PI*2/box.clientWidth;
      pitch=Math.max(-.85,Math.min(.85,drag.pitch+(e.clientY-drag.y)*.008));draw();
    };
    box.onlostpointercapture=()=>{drag=null;};
    box.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=(e.key==='ArrowLeft'?-1:1)*Math.PI/8;
      else pitch=Math.max(-.85,Math.min(.85,pitch+(e.key==='ArrowUp'?-.15:.15)));
      draw();
    };
    canvas.addEventListener('webglcontextlost',()=>showStatic(box));
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);mount(entry.target).catch(()=>showStatic(entry.target));}
  },{rootMargin:'250px'});
  document.querySelectorAll('.pouch-turntable').forEach(box=>{enableInspect(box);observer.observe(box);});
  document.querySelectorAll('[data-pouch-inspect]').forEach(button=>{
    const box=document.querySelector('.pouch-turntable[data-color="'+button.dataset.pouchInspect+'"]');
    if(box)button.addEventListener('click',()=>inspect(box,button));
  });
})();
