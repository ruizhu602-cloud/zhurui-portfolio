// Interactive, dimensionless study of the WANGYE tote. Its surface is left unprinted.
(() => {
  const canvas = document.querySelector('#tote-orbit');
  const mount = canvas.closest('.tote-view');
  const controls = mount.querySelector('.orbit-controls');
  const openButton = controls.querySelector('button');
  const dialog = document.querySelector('#tote-detail');
  const home = canvas.parentElement;
  const caption = mount.querySelector('figcaption');
  const staticCaption = caption.textContent;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true });
  if (!gl) return;

  const vertexShader = `
    attribute vec3 point, normal, color;
    uniform float yaw, pitch;
    uniform vec2 halfView;
    varying vec3 surfaceNormal, materialColor, fabricPosition;
    vec3 rotate(vec3 p) {
      float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
      vec3 turn = vec3(cy*p.x + sy*p.z, p.y, cy*p.z - sy*p.x);
      return vec3(turn.x, cp*turn.y + sp*turn.z, cp*turn.z - sp*turn.y);
    }
    void main() {
      vec3 p = rotate(point - vec3(0.0, 0.325, 0.0));
      gl_Position = vec4(p.xy / halfView, -p.z * 0.40, 1.0);
      surfaceNormal = rotate(normal);
      materialColor = color;
      fabricPosition = point;
    }
  `;
  const fragmentShader = `
    precision mediump float;
    varying vec3 surfaceNormal, materialColor, fabricPosition;
    void main() {
      vec3 n = normalize(surfaceNormal);
      vec3 light = normalize(vec3(-0.45, 0.66, 0.65));
      float diffuse = max(0.0, dot(n, light));
      float fill = max(0.0, dot(n, vec3(0.73, -0.31, 0.60)));
      float weave = sin((fabricPosition.x + fabricPosition.z) * 125.0)
                  * sin(fabricPosition.y * 142.0);
      float lighting = 0.68 + 0.31 * diffuse + 0.12 * fill + 0.006 * weave;
      vec3 tone = materialColor * lighting;
      gl_FragColor = vec4(tone, 1.0);
    }
  `;

  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const cream = [0.92, 0.89, 0.82];
  const sideCloth = [0.89, 0.86, 0.78];
  const lining = [0.73, 0.70, 0.62];
  const baseCloth = [0.81, 0.78, 0.70];
  const tape = [0.37, 0.46, 0.52];
  const webbing = [0.40, 0.49, 0.55];
  const stitch = [0.57, 0.63, 0.66];
  const vertices = [];
  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  function cross(a, b) {
    return [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  }
  function normal(a, b) {
    const vector = cross(a, b);
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
  }
  function vertex(position, direction, color) {
    vertices.push(...position, ...direction, ...color);
  }
  function strip(from, to, colorAt, previous = from, following = to) {
    const count = from.length;
    const direction = (row, before, after, i) => {
      const tangent = subtract(row[(i + 1) % count], row[(i + count - 1) % count]);
      return normal(tangent, subtract(after[i], before[i]));
    };
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const color = typeof colorAt === 'function' ? colorAt(i) : colorAt;
      const a = direction(from, previous, to, i);
      const b = direction(from, previous, to, j);
      const c = direction(to, from, following, j);
      const d = direction(to, from, following, i);
      vertex(from[i], a, color); vertex(from[j], b, color); vertex(to[j], c, color);
      vertex(from[i], a, color); vertex(to[j], c, color); vertex(to[i], d, color);
    }
  }
  function cap(ring, color, facing) {
    const center = [0, 1, 2].map(axis => ring.reduce((sum, point) => sum + point[axis], 0) / ring.length);
    for (let i = 0; i < ring.length; i++) {
      vertex(center, facing, color);
      vertex(ring[i], facing, color);
      vertex(ring[(i + 1) % ring.length], facing, color);
    }
  }

  // Cross sections have broad front panels and recessed side folds. The blue binding
  // follows the same surface so its edges cannot intersect the bag when it turns.
  const panelSegments = 20;
  const cornerSegments = 8;
  const quadrant = panelSegments + cornerSegments;
  function bodyRing([y, width, depth, gusset, scoop = 0]) {
    const points = [];
    const round = 0.054;
    const straightX = width - round;
    const straightZ = depth - round;
    for (let quarter = 0; quarter < 4; quarter++) {
      const front = quarter % 2 === 0;
      const side = quarter < 2 ? 1 : -1;
      for (let i = 0; i < panelSegments; i++) {
        const u = i / panelSegments * 2 - 1;
        const middle = (1 - Math.abs(u)) ** 1.1;
        if (front) {
          points.push([side * u * straightX, y - scoop * middle,
            side * (depth + 0.015 * (1 - u * u))]);
        } else {
          points.push([side * (width - gusset * middle), y - scoop * 0.5 * middle,
            -side * u * straightZ]);
        }
      }
      const cornerAngle = (1 - quarter) * Math.PI / 2;
      const cx = Math.sign(Math.cos(cornerAngle - Math.PI / 4)) * straightX;
      const cz = Math.sign(Math.sin(cornerAngle - Math.PI / 4)) * straightZ;
      for (let i = 0; i < cornerSegments; i++) {
        const angle = cornerAngle - i / cornerSegments * Math.PI / 2;
        points.push([cx + round * Math.cos(angle), y, cz + round * Math.sin(angle)]);
      }
    }
    return points;
  }
  const panelColor = i => {
    if (i % quadrant >= panelSegments) return tape;
    return Math.floor(i / quadrant) % 2 === 0 ? cream : sideCloth;
  };
  const outer = [
    [-1.03, .712, .249, .015],
    [-1.015, .746, .282, .019],
    [-.98, .766, .297, .025],
    [-.93, .77, .303, .027],
    [-.78, .77, .319, .032],
    [-.60, .767, .326, .047],
    [-.22, .759, .324, .064],
    [.21, .748, .312, .084, .004],
    [.62, .735, .294, .105, .017],
    [.858, .726, .277, .123, .033],
    [.9, .729, .278, .127, .035],
    [.916, .724, .272, .126, .036]
  ].map(bodyRing);
  for (let i = 0; i < outer.length - 1; i++) {
    const color = i < 3 || i >= outer.length - 2 ? tape : panelColor;
    strip(outer[i], outer[i + 1], color, outer[i - 1], outer[i + 2]);
  }
  cap(outer[0], baseCloth, [0, -1, 0]);

  // Give the mouth a rolled edge, real thickness and a continuous inner pocket.
  const inner = [
    [.913, .698, .253, .119, .036],
    [.885, .694, .249, .118, .035],
    [.73, .704, .259, .104, .026],
    [.19, .716, .278, .08, .008],
    [-.48, .726, .285, .049],
    [-.83, .72, .268, .028],
    [-.927, .686, .231, .014]
  ].map(bodyRing);
  strip(outer.at(-1), inner[0], tape);
  for (let i = 0; i < inner.length - 1; i++) {
    strip(inner[i], inner[i + 1], i === 0 ? tape : lining, inner[i - 1], inner[i + 2]);
  }
  cap(inner.at(-1), lining, [0, 1, 0]);

  // Two flat, beveled webbing loops, each anchored into its own bag panel.
  const strapProfile = [[.8, 1], [1, .62], [1, -.62], [.8, -1], [-.8, -1], [-1, -.62], [-1, .62], [-.8, 1]];
  for (const side of [-1, 1]) {
    let last;
    for (let i = 0; i <= 64; i++) {
      const t = Math.PI * i / 64;
      const lift = Math.sin(t);
      const x = .394 * Math.cos(t);
      const y = .743 + .918 * lift;
      const z = side * (.285 + .051 * lift);
      const dx = -.394 * lift;
      const dy = .918 * Math.cos(t);
      const width = .083 + .014 * (1 - lift);
      const length = Math.hypot(dx, dy);
      const nx = width * dy / length;
      const ny = -width * dx / length;
      const row = strapProfile.map(([across, depth]) => [x + nx * across, y + ny * across, z + depth * .023]);
      if (last) strip(last, row, webbing);
      else cap(row, webbing, [0, -1, 0]);
      last = row;
    }
    cap(last, webbing, [0, -1, 0]);
    // The small bar tacks indicate where the handle enters the fabric.
    for (const x of [-.394, .394]) {
      const direction = [0, 0, side];
      const z = side * .314;
      const a = [x - .049, .792, z];
      const b = [x + .049, .792, z];
      const c = [x + .049, .797, z];
      const d = [x - .049, .797, z];
      for (const point of [a, b, c, a, c, d]) vertex(point, direction, stitch);
    }
  }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  for (const [index, name] of ['point', 'normal', 'color'].entries()) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 36, index * 12);
  }
  gl.enable(gl.DEPTH_TEST);
  const yawLocation = gl.getUniformLocation(program, 'yaw');
  const pitchLocation = gl.getUniformLocation(program, 'pitch');
  const viewLocation = gl.getUniformLocation(program, 'halfView');

  let yaw = -.42;
  let pitch = -.24;
  let pending = 0;
  let drag = null;
  let returnFocus = openButton;
  function paint() {
    pending = 0;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height || gl.isContextLost()) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Reserve room for the furthest corner across all allowed angles, with no zoom jumps.
    const aspect = width / height;
    const halfHeight = Math.max(1.74, 1.02 / aspect);
    gl.uniform1f(yawLocation, yaw);
    gl.uniform1f(pitchLocation, pitch);
    gl.uniform2f(viewLocation, halfHeight * aspect, halfHeight);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 9);
  }
  function render() {
    if (!pending) pending = requestAnimationFrame(paint);
  }
  function turn(horizontal, vertical) {
    yaw = (yaw + horizontal) % (2 * Math.PI);
    pitch = Math.max(-1.02, Math.min(1.02, pitch + vertical));
    render();
  }
  function zoom(trigger) {
    if (dialog.open) return;
    returnFocus = trigger;
    dialog.showModal();
    dialog.querySelector('.orbit-enlarged').append(canvas);
    render();
    canvas.focus({ preventScroll: true });
  }
  openButton.addEventListener('click', () => zoom(openButton));
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    home.prepend(canvas);
    render();
    if (!returnFocus.hidden && !controls.hidden) returnFocus.focus({ preventScroll: true });
  });
  canvas.addEventListener('dblclick', () => dialog.open ? dialog.close() : zoom(canvas));
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    turn((event.clientX - drag.x) * .012, (event.clientY - drag.y) * .009);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => { if (drag?.id === e.pointerId) drag = null; });
  }
  canvas.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.13], ArrowDown: [0, .13] }[event.key];
    if (!direction) return;
    event.preventDefault();
    turn(...direction);
  });
  canvas.addEventListener('webglcontextlost', () => {
    if (dialog.open) dialog.close();
    mount.classList.remove('ready');
    canvas.hidden = true;
    controls.hidden = true;
    caption.textContent = staticCaption;
  });
  new ResizeObserver(render).observe(canvas);
  mount.classList.add('ready');
  canvas.hidden = false;
  controls.hidden = false;
  caption.textContent = "拖动或按方向键，观察袋口、侧褶和包底。";
})();
