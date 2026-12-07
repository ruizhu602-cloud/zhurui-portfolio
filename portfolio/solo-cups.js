// SOLO cup preview. A single WebGL canvas displays the selected cup.
(() => {
  // Radius, height and material. Separate rim rings keep the edge normals crisp.
  const profile = [
    [0, -.99, 0], [.425, -.99, 0], [.438, -.976, 0], [.605, .77, 0],
    [.607, .789, 0], [.607, .789, 1], [.638, .79, 1], [.654, .799, 1],
    [.657, .810, 1], [.65, .823, 1], [.632, .829, 1], [.635, .845, 1],
    [.648, .852, 1], [.646, .872, 1], [.632, .881, 1], [.605, .885, 1],
    [.589, .908, 1], [.579, 1.025, 1], [.569, 1.04, 1], [.543, 1.044, 1],
    [.526, 1.033, 1], [.522, 1.018, 1], [.485, 1.006, 1], [0, 1.006, 1]
  ];
  const pointsPerVertex = 9;
  const segments = 96;
  const spinDuration = 1600;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let cupMesh;

  function buildCupMesh() {
    const vertices = [];
    const indices = [];
    for (let i = 1; i < profile.length; i++) {
      const [lower, upper] = [profile[i - 1], profile[i]];
      if (lower[2] !== upper[2]) continue;
      const radiusChange = upper[0] - lower[0];
      const heightChange = upper[1] - lower[1];
      const length = Math.hypot(radiusChange, heightChange);
      const start = vertices.length / pointsPerVertex;

      for (const ring of [lower, upper]) {
        const [radius, height, material] = ring;
        for (let step = 0; step <= segments; step++) {
          const u = step / segments;
          const angle = 2 * Math.PI * u;
          const x = Math.sin(angle);
          const z = Math.cos(angle);
          vertices.push(
            radius * x, height, radius * z,
            x * heightChange / length, -radiusChange / length, z * heightChange / length,
            u, 1 - (height + .99) / 1.78, material
          );
        }
      }
      for (let step = 0; step < segments; step++) {
        const a = start + step;
        const b = a + segments + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
  }

  const vertexSource = `
    attribute vec3 point, normal;
    attribute vec2 uv;
    attribute float lid;
    uniform float angle, tilt, aspect;
    varying vec2 wrapUV;
    varying vec3 surfaceNormal, localPoint;
    varying float material;

    void main() {
      float c = cos(angle), s = sin(angle);
      mat3 turn = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
      mat3 elevate = mat3(1., 0., 0., 0., .989, .148, 0., -.148, .989);
      float t = cos(tilt), u = sin(tilt);
      mat3 pose = mat3(t, u, 0., -u, t, 0., 0., 0., 1.) * elevate * turn;
      vec3 p = pose * point;
      // Leave room for the lid on angled cups throughout the full turn.
      float fit = .80 * min(1., aspect / 0.85);
      gl_Position = vec4(p.x * fit / aspect, p.y * fit, -p.z * .2, 1. - p.z * .045);
      surfaceNormal = pose * normal;
      wrapUV = uv;
      material = lid;
      localPoint = point;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec2 wrapUV;
    varying vec3 surfaceNormal, localPoint;
    varying float material;
    uniform sampler2D artwork;

    void main() {
      vec3 n = normalize(surfaceNormal), light = normalize(vec3(-.55, .65, .82));
      float diffuse = max(dot(n, light), 0.);
      vec3 color = texture2D(artwork, wrapUV).rgb * (.78 + .22 * diffuse);
      if (material > .5) {
        float gloss = pow(max(dot(n, normalize(light + vec3(0., 0., 1.))), 0.), 30.);
        color = vec3(.085, .080, .075) * (.68 + diffuse) + vec3(.29) * gloss;
        if (localPoint.y > 1.004 && length((localPoint.xz - vec2(0., .40)) / vec2(.096, .026)) < 1.)
          color = vec3(.022);
      }
      gl_FragColor = vec4(color, 1.);
    }
  `;

  function buildProgram(gl) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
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

  function createRenderer(onContextLost) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true });
    if (!gl) return null;
    const program = buildProgram(gl);
    if (!program) return null;
    gl.useProgram(program);

    cupMesh ??= buildCupMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, cupMesh.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cupMesh.indices, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['point', 3, 0], ['normal', 3, 3], ['uv', 2, 6], ['lid', 1, 8]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, pointsPerVertex * 4, offset * 4);
    }

    gl.enable(gl.DEPTH_TEST);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
    if (anisotropy) {
      const supported = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, supported));
    }
    const angleUniform = gl.getUniformLocation(program, 'angle');
    const aspectUniform = gl.getUniformLocation(program, 'aspect');
    const tiltUniform = gl.getUniformLocation(program, 'tilt');
    canvas.addEventListener('webglcontextlost', onContextLost);

    let uploadedSource;
    return {
      canvas,
      useTexture(image, source) {
        if (gl.isContextLost()) return false;
        uploadedSource = undefined;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        if (gl.getError() !== gl.NO_ERROR) return false;
        uploadedSource = source;
        return true;
      },
      hasTexture(source) {
        return uploadedSource === source && !gl.isContextLost();
      },
      setTilt(tilted) {
        gl.uniform1f(tiltUniform, tilted ? .29 : 0);
      },
      resize() {
        const ratio = Math.min(2, devicePixelRatio || 1);
        const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
        const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform1f(aspectUniform, w / h);
      },
      draw(rotation) {
        if (gl.isContextLost()) return false;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(angleUniform, rotation);
        gl.drawElements(gl.TRIANGLES, cupMesh.indices.length, gl.UNSIGNED_SHORT, 0);
        return true;
      }
    };
  }

  const root = document.getElementById('solo-cup-viewer');
  if (!root) return;
  const stage = root.querySelector('.solo-cup-stage');
  const poster = root.querySelector('#solo-cup-poster');
  const selectedName = root.querySelector('#solo-cup-name');
  const spinButton = root.querySelector('[data-cup-rotate]');
  const choices = [...root.querySelectorAll('button[data-cup-choice]')]
    .filter(button => /^[1-8]$/.test(button.dataset.cupChoice) && button.querySelector('img'));
  if (!stage || !poster || !selectedName || !choices.length) return;

  const textures = window.RuiSoloCupTextures;
  const tiltedCups = new Set(['1', '6', '7', '8']);
  const turn = Math.PI * 2;
  let renderer;
  let ready = false;
  let selected;
  let version = 0;
  let angle = 0;
  let drag;
  let renderFrame;
  let spinFrame;

  function updateSpinButton() {
    if (spinButton) spinButton.hidden = !ready || motionPreference.matches;
  }

  function stopSpin() {
    cancelAnimationFrame(spinFrame);
    spinFrame = undefined;
  }

  function showPoster() {
    stopSpin();
    cancelAnimationFrame(renderFrame);
    renderFrame = undefined;
    drag = undefined;
    ready = false;
    stage.classList.remove('model-ready', 'is-turning');
    renderer?.canvas.remove();
    updateSpinButton();
  }

  function scheduleDraw() {
    if (!ready || renderFrame !== undefined) return;
    renderFrame = requestAnimationFrame(() => {
      renderFrame = undefined;
      if (ready && !renderer.draw(angle)) showPoster();
    });
  }

  async function showModel() {
    const requested = ++version;
    const id = selected.dataset.cupChoice;
    const source = textures?.[id];
    if (!source) return;
    if (renderer === undefined) {
      renderer = createRenderer(() => {
        version++;
        showPoster();
        renderer = null;
      });
    }
    const engine = renderer;
    if (!engine) return;

    try {
      if (!engine.hasTexture(id)) {
        const artwork = new Image();
        artwork.src = source;
        await artwork.decode();
        if (requested !== version || engine !== renderer || !engine.useTexture(artwork, id)) return;
      }
      if (requested !== version || engine !== renderer) return;
      stage.append(engine.canvas);
      engine.setTilt(tiltedCups.has(id));
      engine.resize();
      if (!engine.draw(angle)) {
        showPoster();
        return;
      }
      ready = true;
      stage.classList.add('model-ready');
      updateSpinButton();
    } catch {
      if (requested === version) showPoster();
    }
  }

  function select(choice) {
    if (selected === choice && ready) return;
    version++;
    showPoster();
    selected = choice;
    angle = 0;
    root.dataset.activeCup = choice.dataset.cupChoice;
    const thumbnail = choice.querySelector('img');
    const name = choice.dataset.cupName || thumbnail.alt;
    stage.setAttribute('aria-label', `${name}杯具`);
    poster.alt = name;
    const source = thumbnail.getAttribute('src');
    if (poster.getAttribute('src') !== source) poster.src = source;
    for (const attr of ['width', 'height']) {
      const size = thumbnail.getAttribute(attr);
      if (size) poster.setAttribute(attr, size);
    }
    selectedName.textContent = name;
    choices.forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
  }

  function rotateOnce() {
    if (!ready || motionPreference.matches) return;
    stopSpin();
    const origin = angle;
    const start = performance.now();
    function advance(now) {
      spinFrame = undefined;
      if (!ready || motionPreference.matches) return;
      const fraction = Math.min(1, (now - start) / spinDuration);
      angle = (origin + turn * fraction ** 2 * (3 - 2 * fraction)) % turn;
      if (!renderer.draw(angle)) {
        showPoster();
        return;
      }
      if (fraction < 1) spinFrame = requestAnimationFrame(advance);
    }
    spinFrame = requestAnimationFrame(advance);
  }

  select(choices.find(button => button.dataset.cupChoice === '2') || choices[0]);
  choices.forEach(button => button.addEventListener('click', () => {
    if (selected === button && ready) return;
    select(button);
    void showModel();
  }));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (!ready) void showModel();
    }, { rootMargin: '160px' });
    observer.observe(stage);
  } else {
    void showModel();
  }
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (!ready) return;
      renderer.resize();
      scheduleDraw();
    }).observe(stage);
  } else {
    window.addEventListener('resize', () => {
      if (!ready) return;
      renderer.resize();
      scheduleDraw();
    });
  }

  spinButton?.addEventListener('click', rotateOnce);
  motionPreference.addEventListener('change', () => {
    if (motionPreference.matches) stopSpin();
    updateSpinButton();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSpin();
  });
  stage.addEventListener('pointerdown', event => {
    if (!ready || !event.isPrimary || event.button !== 0 || drag) return;
    stopSpin();
    drag = { id: event.pointerId, x: event.clientX, angle };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-turning');
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    angle = (drag.angle + (event.clientX - drag.x) * turn / Math.max(1, stage.clientWidth)) % turn;
    scheduleDraw();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(name, event => {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      stage.classList.remove('is-turning');
    });
  }
  stage.addEventListener('keydown', event => {
    if (!ready || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    stopSpin();
    angle = (angle + direction * Math.PI / 6) % turn;
    scheduleDraw();
  });
})();
