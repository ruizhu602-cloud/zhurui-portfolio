// SOLO cup carousels. Each row keeps one WebGL canvas for its selected cup.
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
      float fit = .87 * min(1., aspect / 0.85);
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

  function createRenderer(tilted, onContextLost) {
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
    gl.uniform1f(gl.getUniformLocation(program, 'tilt'), tilted ? .29 : 0);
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

  function setupTrack(track, row) {
    const cards = [...track.querySelectorAll(':scope > figure')];
    if (!cards.length) return;
    const posters = cards.map(card => card.querySelector('img'));
    const caption = document.createElement('p');
    caption.className = 'active-cup';
    caption.setAttribute('aria-live', 'polite');
    track.after(caption);
    cards.forEach((card, index) => card.setAttribute('aria-label', posters[index].alt));

    let selected = -1;
    let requestedModel = -1;
    let renderedCard = null;
    let renderer;
    let selectionVersion = 0;
    let visible = false;
    let drag = null;
    let settleTimer;
    let spinFrame;
    let rotation = 0;

    function target(index) {
      const card = cards[index];
      return card.offsetLeft + (card.offsetWidth - track.clientWidth) / 2;
    }

    function nearest() {
      const left = track.scrollLeft;
      return cards.reduce((best, _, index) =>
        Math.abs(target(index) - left) < Math.abs(target(best) - left) ? index : best, 0);
    }

    // Keep the chosen cup in the second visual slot so it always has two neighbours.
    function centerLoop(index) {
      cards.forEach((card, i) => {
        const order = String((i - index + 1 + cards.length) % cards.length);
        if (card.style.order !== order) card.style.order = order;
      });
      const left = target(index);
      if (Math.abs(track.scrollLeft - left) > 1) track.scrollLeft = left;
    }

    function stopSpin() {
      cancelAnimationFrame(spinFrame);
      spinFrame = undefined;
      rotation = 0;
    }

    function showPoster() {
      stopSpin();
      renderedCard?.classList.remove('model-ready');
      renderer?.canvas.remove();
      renderedCard = null;
    }

    function spin() {
      const start = performance.now();
      function paint(now) {
        const fraction = Math.min(1, (now - start) / spinDuration);
        rotation = Math.PI * 2 * fraction ** 2 * (3 - 2 * fraction);
        if (renderer.draw(rotation) && fraction < 1) spinFrame = requestAnimationFrame(paint);
      }
      spinFrame = requestAnimationFrame(paint);
    }

    async function showModel(index) {
      const version = ++selectionVersion;
      showPoster();
      const cup = posters[index].getAttribute('src').match(/cup-view-(\d+)/)?.[1];
      if (!cup) return;
      const source = cup === '1' ? 'assets/cup-print-1-seamless.png' : `assets/cup-print-${cup}.png`;
      if (renderer === undefined) {
        renderer = createRenderer(row === 0, () => {
          selectionVersion++;
          showPoster();
          renderer = null;
        });
      }
      if (!renderer) return;
      if (!renderer.hasTexture(source)) {
        try {
          const artwork = new Image();
          artwork.src = source;
          await artwork.decode();
          if (version !== selectionVersion || !renderer.useTexture(artwork, source)) return;
        } catch {
          return; // Keep the original still image when the texture cannot be decoded or uploaded.
        }
      }
      renderedCard = cards[index];
      renderedCard.append(renderer.canvas);
      renderer.resize();
      if (!renderer.draw(0)) {
        showPoster();
        return;
      }
      renderedCard.classList.add('model-ready');
      if (!motionPreference.matches) spin();
    }

    function settle() {
      clearTimeout(settleTimer);
      if (drag || !visible || document.hidden) return;
      const next = nearest();
      centerLoop(next);
      if (selected !== next) {
        selected = next;
        caption.textContent = posters[next].alt.split('，').at(-1);
      }
      if (requestedModel === next) return;
      requestedModel = next;
      showModel(next);
    }

    function syncVisibility() {
      if (visible && !document.hidden) {
        settle();
      } else {
        clearTimeout(settleTimer);
        selectionVersion++;
        requestedModel = -1;
        showPoster();
      }
    }

    function scheduleSettle() {
      clearTimeout(settleTimer);
      if (visible && !document.hidden) settleTimer = setTimeout(settle, 150);
    }

    centerLoop(0);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncVisibility();
      });
      observer.observe(track);
    } else {
      visible = true;
      syncVisibility();
    }

    new ResizeObserver(() => {
      if (!drag && track.clientWidth > 0) centerLoop(Math.max(0, selected));
      if (renderedCard) {
        renderer.resize();
        renderer.draw(rotation);
      }
    }).observe(track);

    document.addEventListener('visibilitychange', syncVisibility);
    motionPreference.addEventListener('change', () => {
      if (!motionPreference.matches || !renderedCard) return;
      stopSpin();
      renderer.draw(0);
    });

    track.addEventListener('scroll', scheduleSettle, { passive: true });
    track.addEventListener('scrollend', settle);
    track.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || drag) return;
      drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft };
      track.classList.add('is-dragging');
      track.setPointerCapture(event.pointerId);
    });
    track.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) track.scrollLeft = drag.left + drag.x - event.clientX;
    });
    track.addEventListener('lostpointercapture', event => {
      if (drag?.id !== event.pointerId) return;
      const next = nearest();
      drag = null;
      track.classList.remove('is-dragging');
      track.scrollTo({ left: target(next), behavior: motionPreference.matches ? 'auto' : 'smooth' });
      scheduleSettle();
    });
    track.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (nearest() + step + cards.length) % cards.length;
      track.scrollTo({ left: target(next), behavior: motionPreference.matches ? 'auto' : 'smooth' });
      scheduleSettle();
    });
  }

  document.querySelectorAll('.cup-track').forEach(setupTrack);
})();
