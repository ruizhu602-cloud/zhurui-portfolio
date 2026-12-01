// Dimensionless study of the tote silhouette, side fold and reinforced rim.
(() => {
  const mount = document.querySelector('.tote-view');
  const canvas = document.querySelector('#tote-orbit');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const controls = mount.querySelector('.orbit-controls');
  const dialog = document.querySelector('#tote-detail');
  let yaw = -.40, pitch = .12, drag = null;
  const faces = [], tau = 2 * Math.PI;
  const fabric = [219, 212, 189], binding = [79, 103, 110];
  function quad(points, color) { faces.push({points, color}); }
  function loft(a, b, color) {
    a.forEach((p,i) => {
      const j = (i+1) % a.length;
      quad([p,a[j],b[j],b[i]],color);
    });
  }
  function rim(y, scale = 1) {
    const ring = [];
    for (let i=0;i<80;i++) {
      const t=tau*i/80, c=Math.cos(t), s=Math.sin(t);
      let x=Math.sign(c)*Math.pow(Math.abs(c),.21);
      const z=Math.sign(s)*Math.pow(Math.abs(s),.39);
      const level=Math.min(1,Math.max(0,(y+1.05)/2));
      x *= 1 - .13 * level * Math.pow(Math.max(0,1-Math.abs(z)),2);
      const depth=.29+.073*Math.sin(level*Math.PI)-.055*level;
      ring.push([x*.79*scale,y,z*depth*scale]);
    }
    return ring;
  }
  let last=rim(-1.06,.95);
  quad([...last].reverse(),[133,144,137]);
  for (let j=1;j<=24;j++) {
    const y=-1.06+j*2/24;
    const next=rim(y,j===1?.985:1);
    loft(last,next,j===1?binding:fabric);last=next;
  }
  const inner=rim(.927,.968);
  loft(last,inner,binding);
  loft(inner,rim(.71,.943),[150,147,129]);
  quad(rim(.71,.943),[106,105,93]);
  // Separate flat webbing loops with broad faces and narrow edges.
  for (const side of [-1,1]) {
    let prev;
    for(let i=0;i<=80;i++) {
      const t=Math.PI*i/80;
      const x=.41*Math.cos(t), y=.82+.92*Math.sin(t);
      const dx=-.41*Math.sin(t), dy=.92*Math.cos(t);
      const norm=Math.hypot(dx,dy);
      const nx=.052*dy/norm, ny=-.052*dx/norm;
      const z=side*(.251+.045*Math.sin(t));
      const row=[[x+nx,y+ny,z+.014],[x-nx,y-ny,z+.014],[x-nx,y-ny,z-.014],[x+nx,y+ny,z-.014]];
      if(prev)loft(prev,row,binding);
      prev=row;
    }
  }
  for(const side of [-1,1]) {
    for(const sign of [-1,1]) {
      let prev;
      for(let j=0;j<=26;j++) {
        const y=-1.055+1.997*j/26;
        const ring=rim(y,j===0?.95:1);
        const k=(side===1?(sign===1?7:33):(sign===1?73:47));
        const p=ring[k];
        const row=Array.from({length:6},(_,i)=>[p[0]+.012*Math.cos(tau*i/6),y,p[2]+.012*Math.sin(tau*i/6)]);
        if(prev)loft(prev,row,binding);
        prev=row;
      }
    }
  }
  let pending = false;
  function render() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; paint(); });
  }
  function paint() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
    if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
    ctx.clearRect(0,0,w,h);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const size=Math.min(w*.43,h*.306), cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const project=([x,y,z])=>{
      const xx=x*cy+z*sy, zz=z*cy-x*sy;
      return [xx,(y-.34)*cp-zz*sp,zz*cp+(y-.34)*sp];
    };
    const queue=faces.map(f=>{
      const v=f.points.map(project);
      return {v,col:f.color,depth:v.reduce((s,p)=>s+p[2],0)/v.length};
    }).sort((a,b)=>a.depth-b.depth);
    for(const {v,col} of queue){
      const e=v[1].map((n,i)=>n-v[0][i]), f=v[2].map((n,i)=>n-v[0][i]);
      let nx=e[1]*f[2]-e[2]*f[1],ny=e[2]*f[0]-e[0]*f[2],nz=e[0]*f[1]-e[1]*f[0];
      if(nz<0){nx=-nx;ny=-ny;nz=-nz;}
      const light=.80+.22*(-.52*nx+.58*ny+.63*nz)/(Math.hypot(nx,ny,nz)||1);
      ctx.fillStyle=ctx.strokeStyle='rgb('+col.map(c=>Math.round(c*light)).join(',')+')';
      ctx.beginPath();v.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](w/2+x*size,h/2-y*size));
      ctx.closePath();ctx.fill();ctx.lineWidth=.65;ctx.stroke();
    }
  }
  const home=canvas.parentElement;
  function zoom(){if(dialog.open)return;dialog.showModal();dialog.querySelector('.orbit-enlarged').append(canvas);render();canvas.focus();}
  dialog.addEventListener('close',()=>{home.prepend(canvas);render();controls.querySelector('button').focus();});
  controls.querySelector('button').onclick=zoom;
  dialog.querySelector('button').onclick=()=>dialog.close();
  canvas.ondblclick=()=>dialog.open?dialog.close():zoom();
  canvas.onpointerdown=e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw+=(e.clientX-drag[0])*.012;
    pitch=Math.max(-.86,Math.min(.86,pitch+(drag[1]-e.clientY)*.008));
    drag=[e.clientX,e.clientY];render();
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    const dir={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]}[e.key];
    if(!dir)return;e.preventDefault();yaw+=dir[0];pitch=Math.max(-.86,Math.min(.86,pitch+dir[1]));render();
  };
  new ResizeObserver(render).observe(canvas);
  mount.classList.add('ready');canvas.hidden=false;controls.hidden=false;
})();
