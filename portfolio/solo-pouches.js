(() => {
  // Keep image navigation local. WebGL uses the embedded copies below so file://
  // browsers never have to upload a potentially cross-origin canvas.
  const productAssets = new URL('assets/product/', document.currentScript.src);
  const sourceData = window.RuiSoloPouchData;
  const cameraPerspective = 0.04;
  const pouchWidth = 1.045;
  const defaultYaw = -0.17;
  const defaultPitch = 0.04;
  const footContour = [
    [-0.6045, -1.0082, -0.1382], [-0.6045, -1.0082, 0.124], [-0.5989, -1.0084, -0.1756], [-0.5989, -1.0084, 0.1615],
    [-0.5966, -1.0084, -0.1845], [-0.5966, -1.0084, 0.1704], [-0.5936, -1.007, -0.1903], [-0.5936, -1.007, 0.1767],
    [-0.5854, -1.0094, -0.1941], [-0.5044, -1.0155, 0.2352], [-0.4771, -1.0175, 0.2461], [-0.4362, -1.0201, -0.2607],
    [-0.1636, -1.0282, -0.3012], [-0.15, -1.0283, 0.3059], [0.0682, -1.0286, 0.3081], [0.1091, -1.0285, -0.3078],
    [0.3953, -1.0223, 0.2717], [0.4226, -1.0209, 0.264], [0.4499, -1.0193, -0.2556], [0.4635, -1.0184, -0.2516],
    [0.5854, -1.0094, 0.1971], [0.5936, -1.007, -0.1827], [0.5936, -1.007, 0.1917], [0.5966, -1.0084, -0.1766],
    [0.5966, -1.0084, 0.1853], [0.6008, -1.0083, -0.1579], [0.6008, -1.0083, 0.1666], [0.6053, -1.0082, -0.1102],
  ];
  const vertexSource = `
    attribute vec3 pos,norm; attribute vec2 uv; attribute float side;
    uniform vec2 angles;
    uniform vec4 camera;
    varying highp vec2 tex; varying mediump vec3 normal; varying mediump float face;
    void main(){
      float c=cos(angles.x),s=sin(angles.x),h=cos(angles.y),k=sin(angles.y);
      mat3 rot=mat3(1.,0.,0.,0.,h,k,0.,-k,h)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
      vec3 p=rot*vec3(pos.x*camera.w,pos.yz);
      gl_Position=vec4(p.x*camera.x/camera.y,p.y*camera.x,-p.z*.23,1.-p.z*camera.z);
      normal=rot*vec3(norm.x/camera.w,norm.yz);
      tex=uv;
      face=side;
    }`;
  const fragmentSource = `
    precision mediump float;
    uniform sampler2D front,back;
    varying highp vec2 tex; varying mediump vec3 normal; varying mediump float face;
    float band(float point,float center,float width){
      float distance=(point-center)/width;
      return exp(-distance*distance);
    }
    void main(){
      vec3 paper=vec3(.91,.86,.77);
      float relief=0.;
      bool printedFront=face>.5 && face<1.5;
      bool printedBack=face<-.5;
      if(printedFront || printedBack){
        if(printedFront)paper=texture2D(front,tex).rgb;
        else paper=texture2D(back,tex).rgb;
        // Pressed grooves stay above the artwork and fade before the side welds.
        float across=smoothstep(.025,.065,tex.x)*(1.-smoothstep(.935,.975,tex.x));
        float seal=.013*band(tex.y,.027,.004)-.022*band(tex.y,.035,.004)
                  +.012*band(tex.y,.047,.005)-.015*band(tex.y,.054,.005);
        float zipper=.021*band(tex.y,.076,.005)-.030*band(tex.y,.083,.004);
        relief=(seal+zipper)*across;
      }else if(face>1.5){
        float rim=min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y));
        float seam=band(tex.y,.5,.016);
        float weld=1.-smoothstep(.014,.028,rim);
        relief=-.15*seam-.10*weld;
      }
      vec3 n=normalize(normal);
      vec3 key=normalize(vec3(-.50,.66,.86));
      vec3 fill=normalize(vec3(.68,.12,.76));
      float illumination=.67+.25*max(0.,dot(n,key))+.12*max(0.,dot(n,fill))+relief;
      float sheen=.018*pow(max(0.,dot(n,normalize(key+vec3(0.,0.,1.)))),18.);
      // Shade in approximate linear light to preserve the cream and ink of the source prints.
      vec3 color=paper*sqrt(clamp(illumination,.42,1.)) + paper*sheen;
      gl_FragColor=vec4(color,1.);
    }`;

  const assetPath = (color, side) => new URL(`solo-${color}-${side}-master.webp`, productAssets).href;
  const clampPitch = pitch => Math.max(-0.85, Math.min(0.85, pitch));
  let meshRequest;

  function loadMesh() {
    if (!meshRequest) {
      meshRequest = Promise.resolve().then(() => {
        if (!sourceData?.mesh) throw new Error('SOLO pouch mesh unavailable');
        const binary = atob(sourceData.mesh);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const header = new DataView(bytes.buffer);
        const count = header.getUint32(0, true);
        const indexCount = header.getUint32(4, true);
        if (8 + count * 36 + indexCount * 2 !== bytes.length) throw new Error('Invalid SOLO pouch mesh');
        return {
          vertices: new Float32Array(bytes.buffer, 8, count * 9),
          indices: new Uint16Array(bytes.buffer, 8 + count * 36, indexCount)
        };
      }).catch(error => {
        meshRequest = undefined;
        throw error;
      });
    }
    return meshRequest;
  }

  async function loadPrint(color, side) {
    const source = sourceData?.textures[`${color}-${side}`];
    if (!source) throw new Error('SOLO pouch texture unavailable');
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  }

  function makeProgram(gl) {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        gl.deleteProgram(program);
        return null;
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    return program;
  }

  function viewScale(aspect) {
    // Reserve room for both ends of the bag even during a full turn at maximum pitch.
    return 0.74 * Math.min(1, aspect / 0.76);
  }

  function setContactShadow(box, yaw, pitch, ratio, scale) {
    // Project the standing edge into the same view as the model.
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    let bottom = -Infinity;
    let left = Infinity;
    let right = -Infinity;
    for (const [localX, y, z] of footContour) {
      const x = localX * pouchWidth;
      const depth = -sinYaw * x + cosYaw * z;
      const camera = 1 - (sinPitch * y + cosPitch * depth) * cameraPerspective;
      const projectedX = 50 + 50 * scale * (cosYaw * x + sinYaw * z) / (ratio * camera);
      const projectedY = 50 - 50 * scale * (cosPitch * y - sinPitch * depth) / camera;
      bottom = Math.max(bottom, projectedY);
      left = Math.min(left, projectedX);
      right = Math.max(right, projectedX);
    }
    box.style.setProperty('--foot-y', `${bottom}%`);
    box.style.setProperty('--foot-x', `${(left + right) / 2}%`);
    box.style.setProperty('--foot-width', `${right - left}%`);
    box.style.setProperty('--foot-opacity', Math.max(0, 0.8 - Math.abs(pitch)));
  }

  function makeRenderer(box, canvas, gl, program, mesh, prints, isExpanded, onFreeView) {
    gl.useProgram(program);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['pos', 3, 0], ['uv', 2, 3], ['norm', 3, 5], ['side', 1, 8]]) {
      const attribute = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 36, offset * 4);
    }
    gl.enable(gl.DEPTH_TEST);

    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
    const maxAnisotropy = anisotropy && Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
    const textureLimit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const textures = ['front', 'back'].map((side, index) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (maxAnisotropy) {
        gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, maxAnisotropy);
      }
      gl.uniform1i(gl.getUniformLocation(program, side), index);
      return texture;
    });
    const cameraLocation = gl.getUniformLocation(program, 'camera');
    const anglesLocation = gl.getUniformLocation(program, 'angles');
    let yaw = defaultYaw;
    let pitch = defaultPitch;
    let width = box.clientWidth;
    let height = box.clientHeight;
    let frame = 0;
    let detailLevel = -1;
    let drag;

    function uploadPrints(highDetail) {
      const printCanvas = document.createElement('canvas');
      printCanvas.width = Math.min(textureLimit, highDetail ? 2048 : 1024);
      printCanvas.height = Math.min(textureLimit, highDetail ? 4096 : 2048);
      const context = printCanvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      prints.forEach((image, index) => {
        context.drawImage(image, 0, 0, printCanvas.width, printCanvas.height);
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, textures[index]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, printCanvas);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      detailLevel = Number(highDetail);
    }

    function paint() {
      frame = 0;
      if (!width || !height || gl.isContextLost()) return;
      const expanded = isExpanded();
      const dpr = Math.min(3, Math.max(expanded ? 2 : 1.5, window.devicePixelRatio), 4096 / Math.max(width, height));
      const pixelWidth = Math.max(1, Math.round(width * dpr));
      const pixelHeight = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      // The mastering images are reused for large dialogs. Inline views only need the smaller mip chain.
      const highDetail = expanded && pixelHeight > 1600 && textureLimit > 2048;
      if (detailLevel !== Number(highDetail)) uploadPrints(highDetail);
      const ratio = pixelWidth / pixelHeight;
      const scale = viewScale(ratio);
      setContactShadow(box, yaw, pitch, ratio, scale);
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(cameraLocation, scale, ratio, cameraPerspective, pouchWidth);
      gl.uniform2f(anglesLocation, yaw, pitch);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    }

    function render() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function setView(side) {
      yaw = defaultYaw + (side === 'back' ? Math.PI : 0);
      pitch = defaultPitch;
      render();
    }

    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      render();
    });
    const input = new AbortController();
    const options = { signal: input.signal };
    box.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, width: Math.max(1, width), yaw, pitch };
      box.setPointerCapture(event.pointerId);
    }, options);
    box.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      yaw = drag.yaw + (event.clientX - drag.x) * Math.PI * 2 / drag.width;
      pitch = clampPitch(drag.pitch + (event.clientY - drag.y) * 0.008);
      onFreeView();
      render();
    }, options);
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      box.addEventListener(eventName, event => {
        if (event.pointerId === drag?.id) drag = null;
      }, options);
    }
    box.addEventListener('keydown', event => {
      const rotation = { ArrowLeft: [-Math.PI / 8, 0], ArrowRight: [Math.PI / 8, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[event.key];
      if (!rotation) return;
      event.preventDefault();
      yaw += rotation[0];
      pitch = clampPitch(pitch + rotation[1]);
      onFreeView();
      render();
    }, options);

    function destroy() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      input.abort();
      canvas.remove();
      textures.forEach(texture => gl.deleteTexture(texture));
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(program);
    }

    try {
      paint();
      resize.observe(box);
      return { render, destroy, setView };
    } catch (error) {
      destroy();
      throw error;
    }
  }

  const boxes = [...document.querySelectorAll('.pouch-turntable[data-color]')]
    .filter(box => ['teal', 'brown'].includes(box.dataset.color) && box.querySelector('img'));
  if (!boxes.length) return;

  const inspection = document.createElement('dialog');
  inspection.className = 'pouch-inspection';
  inspection.setAttribute('aria-label', '包装放大观察');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '关闭';
  inspection.append(close);
  document.body.append(inspection);
  let activeInspection;

  function setupBox(box) {
    const color = box.dataset.color;
    const name = color === 'teal' ? '青绿款' : '棕色款';
    const poster = box.querySelector('img');
    const inlinePoster = poster.getAttribute('src');
    const inlineAlt = poster.alt;
    const isExpanded = () => activeInspection?.box === box;
    const getSide = button => button.dataset.pouchView || button.value;
    const viewButtons = [...document.querySelectorAll('button[data-pouch-view]')]
      .filter(button => button.dataset.color === color && ['front', 'back'].includes(getSide(button)));
    let state = 'idle';
    let renderer;
    let preset = 'front';
    let stillSide = 'front';
    let useFlatPoster = false;

    function markView(side) {
      preset = side;
      viewButtons.forEach(button => button.setAttribute('aria-pressed', String(getSide(button) === side)));
    }

    function updatePoster() {
      const useMaster = isExpanded() || useFlatPoster;
      const path = useMaster ? assetPath(color, stillSide) : inlinePoster;
      if (poster.getAttribute('src') !== path) poster.src = path;
      poster.alt = useMaster ? `${name}包装${stillSide === 'back' ? '背面' : '正面'}平面稿` : inlineAlt;
    }

    function setPreset(side) {
      stillSide = side;
      useFlatPoster = true;
      markView(side);
      if (renderer) renderer.setView(side);
      else updatePoster();
      void load();
    }
    viewButtons.forEach(button => button.addEventListener('click', () => setPreset(getSide(button))));
    markView(preset);

    function showStatic() {
      renderer?.destroy();
      renderer = undefined;
      box.classList.remove('ready', 'model-ready');
      box.setAttribute('aria-label', `${name}包装平面稿，按 Enter 放大查看`);
      markView(stillSide);
      updatePoster();
    }

    async function load() {
      if (state !== 'idle') return;
      state = 'loading';
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
      const program = gl && makeProgram(gl);
      if (!program) {
        state = 'unavailable';
        showStatic();
        return;
      }
      canvas.addEventListener('webglcontextlost', () => {
        state = 'unavailable';
        showStatic();
      }, { once: true });
      try {
        const [mesh, front, back] = await Promise.all([loadMesh(), loadPrint(color, 'front'), loadPrint(color, 'back')]);
        if (gl.isContextLost()) {
          state = 'unavailable';
          showStatic();
          return;
        }
        box.append(canvas);
        renderer = makeRenderer(box, canvas, gl, program, mesh, [front, back], isExpanded, () => {
          if (preset !== null) markView(null);
        });
        if (preset === 'back') renderer.setView(preset);
        box.classList.add('ready', 'model-ready');
        box.setAttribute('aria-label', `${name}立体包装，可拖动或按方向键旋转，按 Enter 放大查看`);
        state = 'ready';
      } catch {
        if (state !== 'unavailable') state = 'idle';
        gl.deleteProgram(program);
        canvas.remove();
        showStatic();
      }
    }

    function inspect(trigger = box) {
      if (activeInspection) return;
      if (typeof inspection.showModal !== 'function') {
        useFlatPoster = true;
        updatePoster();
        box.focus({ preventScroll: true });
        return;
      }
      const anchor = document.createComment('包装原位置');
      box.before(anchor);
      activeInspection = {
        box, anchor, trigger,
        reset() {
          updatePoster();
          renderer?.render();
        }
      };
      inspection.append(box);
      inspection.showModal();
      document.documentElement.classList.add('inspecting-pouch');
      if (state === 'ready') renderer.render();
      else updatePoster();
      // A new explicit request can retry a failed asset load.
      void load();
      box.focus({ preventScroll: true });
    }

    box.setAttribute('aria-keyshortcuts', 'Enter');
    box.addEventListener('dblclick', event => {
      event.preventDefault();
      inspect();
    });
    box.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      inspect();
    });
    let previousTap;
    let startTap;
    box.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        startTap = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      }
    });
    box.addEventListener('pointercancel', event => {
      if (event.pointerId !== startTap?.id) return;
      startTap = previousTap = undefined;
    });
    box.addEventListener('pointerup', event => {
      if (event.pointerId !== startTap?.id) return;
      const tap = { x: event.clientX, y: event.clientY, time: performance.now() };
      const isTap = tap.time - startTap.time < 320 && Math.hypot(tap.x - startTap.x, tap.y - startTap.y) < 10;
      startTap = undefined;
      if (isTap && previousTap && tap.time - previousTap.time < 360 && Math.hypot(tap.x - previousTap.x, tap.y - previousTap.y) < 22) {
        previousTap = undefined;
        inspect();
      } else {
        previousTap = isTap ? tap : undefined;
      }
    });
    return { load, inspect };
  }

  close.addEventListener('click', () => inspection.close());
  inspection.addEventListener('close', () => {
    if (!activeInspection) return;
    const { box, anchor, trigger, reset } = activeInspection;
    activeInspection = undefined;
    anchor.replaceWith(box);
    reset();
    document.documentElement.classList.remove('inspecting-pouch');
    trigger.focus({ preventScroll: true });
  });

  const models = new Map(boxes.map(box => [box, setupBox(box)]));
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      void models.get(target).load();
    }
  }, { rootMargin: '250px' });
  boxes.forEach(box => observer.observe(box));
  document.querySelectorAll('[data-pouch-inspect]').forEach(button => {
    const box = boxes.find(model => model.dataset.color === button.dataset.pouchInspect);
    if (box) button.addEventListener('click', () => models.get(box).inspect(button));
  });
})();
