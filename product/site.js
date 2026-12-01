const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');

function initBagGallery(gallery) {
  const designs = [
    [3, '米白单花', '放大一朵蓝白花，让花瓣穿过左侧与底边。'],
    [0, '满版花纹', '重复的蓝白花之间，穿插小尺度方孔圆纹。'],
    [1, '竹影', '竹枝从右下向左上伸展，右侧留出蓝紫色空白。'],
    [2, '回旋', '细小符号沿弧线汇集，在蓝色袋面上形成回环。'],
    [4, '深蓝肖像', '用米白线条勾出侧脸与衣领，让织物底色参与人物造型。'],
    [5, '方孔圆纹', '三枚不同大小的圆纹沿对角线排列。']
  ];
  const stage = gallery.querySelector('.stage');
  const rail = stage.querySelector('.rail');
  const name = gallery.querySelector('#name');
  const detail = gallery.querySelector('#desc');
  const count = gallery.querySelector('#count');
  const total = designs.length;
  const slots = [rail.firstElementChild];
  const images = [slots[0].querySelector('img')];
  const otherSlots = document.createDocumentFragment();
  for (const [asset, title] of designs.slice(1)) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.setAttribute('aria-hidden', 'true');
    const image = new Image();
    image.loading = 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    image.alt = title;
    image.src = `assets/bag${asset}.webp`;
    slot.append(image);
    otherSlots.append(slot);
    slots.push(slot);
    images.push(image);
  }
  rail.append(otherSlots);

  let position = 0;
  let selected = -1;
  let landing = 0;
  let drag = null;
  let spacing = 1;
  let snapFrame = 0;
  let dragFrame = 0;
  let swingFrame = 0;
  let swingAngle = 0;
  let swingSpeed = 0;
  let swingTime = 0;
  const wrap = index => (index % total + total) % total;

  function swing(now) {
    const dt = Math.min(.032, (now - swingTime) / 1000);
    swingTime = now;
    swingSpeed += (-145 * swingAngle - 10 * swingSpeed) * dt;
    swingAngle += swingSpeed * dt;
    if (lessMotion.matches || Math.abs(swingAngle) + Math.abs(swingSpeed) < .045) {
      swingAngle = 0;
      swingSpeed = 0;
      swingFrame = 0;
    } else {
      swingFrame = requestAnimationFrame(swing);
    }
    const transform = `rotate(${swingAngle}deg)`;
    for (const image of images) image.style.transform = transform;
  }

  function paint(value) {
    if (value !== position && !lessMotion.matches) {
      swingSpeed = Math.max(-95, Math.min(95, swingSpeed - (value - position) * 145));
      if (!swingFrame) {
        swingTime = performance.now();
        swingFrame = requestAnimationFrame(swing);
      }
    }
    position = value;
    const index = wrap(Math.round(position));
    slots.forEach((slot, i) => {
      let offset = (i - position) % total;
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;
      slot.style.transform = `translateX(${offset * spacing}px)`;
      const distance = Math.abs(offset);
      slot.style.opacity = (1 - Math.min(1, distance) * .47) * Math.max(0, Math.min(1, 2 - distance));
    });
    if (selected === index) return;
    slots[selected]?.setAttribute('aria-hidden', 'true');
    slots[index].removeAttribute('aria-hidden');
    selected = index;
    name.textContent = designs[index][1];
    detail.textContent = designs[index][2];
    count.textContent = `${index + 1} / ${total}`;
  }

  function snap(target) {
    cancelAnimationFrame(snapFrame);
    snapFrame = 0;
    const origin = position;
    landing = target;
    if (origin === target || lessMotion.matches) {
      paint(target);
      position = landing = wrap(target);
      return;
    }
    const start = performance.now();
    function advance(now) {
      const t = Math.min(1, (now - start) / 280);
      paint(target + (origin - target) * (1 - t) ** 3);
      if (t < 1) {
        snapFrame = requestAnimationFrame(advance);
      } else {
        position = landing = wrap(target);
        snapFrame = 0;
      }
    }
    snapFrame = requestAnimationFrame(advance);
  }

  function measure() {
    spacing = Math.max(1, stage.clientWidth * Number(getComputedStyle(stage).getPropertyValue('--spacing')));
    paint(position);
  }
  function step(direction) {
    if (!drag) snap((snapFrame ? landing : Math.round(position)) + direction);
  }
  function paintDrag() {
    dragFrame = 0;
    if (drag) paint(drag.origin + (drag.start - drag.current) / spacing);
  }
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    cancelAnimationFrame(dragFrame);
    if (event.type === 'pointerup') drag.current = event.clientX;
    paintDrag();
    drag = null;
    snap(Math.round(position));
  }
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    cancelAnimationFrame(snapFrame);
    snapFrame = 0;
    drag = { id: event.pointerId, start: event.clientX, current: event.clientX, origin: position };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    drag.current = event.clientX;
    if (!dragFrame) dragFrame = requestAnimationFrame(paintDrag);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, finishDrag);
  }
  stage.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  for (const button of gallery.querySelectorAll('[data-bag-step]')) {
    button.disabled = false;
    button.addEventListener('click', () => step(Number(button.dataset.bagStep)));
  }
  lessMotion.addEventListener('change', () => {
    if (!lessMotion.matches) return;
    cancelAnimationFrame(swingFrame);
    swing(performance.now());
    if (snapFrame) snap(landing);
  });
  measure();
  new ResizeObserver(measure).observe(stage);
}

function prepareBagGallery() {
  const gallery = document.querySelector('#collection');
  let initialized = false;
  function initialize() {
    if (initialized) return;
    initialized = true;
    observer.disconnect();
    initBagGallery(gallery);
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) initialize();
  }, { rootMargin: '300px 0px' });
  observer.observe(gallery);
  gallery.addEventListener('focusin', initialize, { once: true });
  const collectionLink = document.querySelector('.case-jumps a[href="#collection"]');
  collectionLink.addEventListener('click', initialize, { once: true });
  if (location.hash === '#collection') initialize();
}

function initFeaturedProjects() {
  const hero = document.querySelector('.hero');
  const buttons = [...hero.querySelectorAll('.hero-picker button')];
  const images = [...hero.querySelectorAll('.hero-images i')];
  const title = hero.querySelector('.caption h2');
  const subtitle = hero.querySelector('.caption > p');
  const description = hero.querySelector('.hero-description');
  const link = hero.querySelector('.cta');
  const projects = [
    ['wangye', 'WANGYE', '包袋概念设计 · 场景效果图', '#concept', '让角色纹样，走入日常。'],
    ['solo', 'SOLO', '咖啡包装设计 · 场景效果图', '#solo', '从一袋咖啡，到每一杯日常。']
  ];
  let soloCover;
  let requestedProject = 0;
  function prepareSolo() {
    if (soloCover) return soloCover;
    const image = new Image();
    image.src = 'assets/solo-scene.webp';
    soloCover = image.decode().then(() => {
      images[1].style.backgroundImage = `url("${image.src}")`;
      return true;
    }, () => {
      soloCover = undefined;
      return false;
    });
    return soloCover;
  }
  async function select(index) {
    requestedProject = index;
    if (index === 1 && !(await prepareSolo())) {
      if (requestedProject !== index) return;
      images[1].style.backgroundImage = 'url("assets/solo-hero.webp")';
    }
    if (requestedProject !== index) return;
    const [project, name, line, target, summary] = projects[index];
    hero.dataset.project = project;
    title.textContent = name;
    subtitle.textContent = line;
    description.textContent = summary;
    link.href = target;
    images.forEach((image, i) => image.classList.toggle('shown', i === index));
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  buttons[1].addEventListener('focus', prepareSolo, { once: true });
  buttons[1].addEventListener('pointerenter', prepareSolo, { once: true });
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
}

function initPageNavigation() {
  function openDisclosure(hash) {
    const target = document.getElementById(hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) openDisclosure(link.hash);
  });
  addEventListener('hashchange', () => openDisclosure(location.hash));
  openDisclosure(location.hash);

  const arrivals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('chapter-arrival');
      arrivals.unobserve(entry.target);
    }
  }, { threshold: .04 });
  const chapters = document.querySelectorAll('.product-intro, .pattern-study, #collection .heading, #solo-title, .cups, #about h2');
  for (const chapter of chapters) arrivals.observe(chapter);

  const header = document.querySelector('body > header');
  const bar = header.querySelector('.reading-progress');
  const nav = [...header.querySelectorAll('nav a[href^="#"]')].map(link => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  }));
  const footer = nav.at(-1);
  let activeLink;
  let progress;
  let pending = 0;
  const scenes = new Map();
  const visible = new Set();
  const scenesObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    schedule();
  }, { rootMargin: '100px 0px' });
  // Observe stationary containers so animated children cannot feed back into their offsets.
  for (const [container, selector, travel] of [
    ['.hero', '.hero-images', 65], ['.product-feature', 'img', 23],
    ['.study figure', 'img', 10], ['.stage', '.rail', 12],
    ['.cup-track', 'figure', 8], ['footer', 'small, h2', 10]
  ]) {
    for (const scene of document.querySelectorAll(container)) {
      const nodes = [...scene.querySelectorAll(selector)];
      nodes.forEach(node => node.classList.add('depth-layer'));
      scenes.set(scene, { nodes, travel });
      scenesObserver.observe(scene);
    }
  }

  function draw() {
    pending = 0;
    const height = innerHeight;
    const available = document.documentElement.scrollHeight - height;
    const position = scrollY;
    const headerLine = header.offsetHeight + 32;
    let current;
    for (const { link, section } of nav) {
      if (section.getBoundingClientRect().top <= headerLine) current = link;
    }
    if (position >= available - 2 && footer.section.getBoundingClientRect().top < height) current = footer.link;
    const nextProgress = available > 0 ? Math.min(1, Math.max(0, position / available)) : 1;
    const scale = innerWidth <= 700 ? .52 : 1;
    const offsets = [];
    if (!lessMotion.matches) {
      for (const scene of visible) {
        const rect = scene.getBoundingClientRect();
        const ratio = (height - rect.height - 2 * rect.top) / (height + rect.height);
        const { nodes, travel } = scenes.get(scene);
        const offset = Math.max(-1, Math.min(1, ratio)) * travel * scale;
        offsets.push([nodes, `${offset.toFixed(2)}px`]);
      }
    }
    if (nextProgress !== progress) {
      progress = nextProgress;
      bar.style.transform = `scaleX(${progress})`;
    }
    if (activeLink !== current) {
      activeLink?.removeAttribute('aria-current');
      current?.setAttribute('aria-current', 'location');
      activeLink = current;
    }
    for (const [nodes, offset] of offsets) {
      for (const node of nodes) node.style.setProperty('--depth-y', offset);
    }
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(draw);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  lessMotion.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(document.body);
  schedule();
}

function initShowcaseScripts() {
  const loaders = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) loaders.get(target)();
    }
  }, { rootMargin: '480px 0px' });
  const showcases = [
    ['#tote-heading', '#tote-heading', 'tote.js?v=showcase-3'],
    ['.pouch-models', '#solo-pouch-3d', 'pouch-models.js?v=studio-pouch-4'],
    ['#solo-cups', '#solo-cups', 'cup-models.js?v=showcase-3']
  ];
  for (const [selector, anchor, source] of showcases) {
    const area = document.querySelector(selector);
    let request;
    let loaded = false;
    function load() {
      if (request) return request;
      observer.unobserve(area);
      request = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = source;
        script.onload = () => {
          loaded = true;
          resolve();
        };
        script.onerror = () => {
          script.remove();
          request = undefined;
          reject(new Error(`Could not load ${source}`));
        };
        document.head.append(script);
      });
      return request;
    }
    const warm = () => { load().catch(() => {}); };
    loaders.set(area, warm);
    observer.observe(area);
    area.addEventListener('focusin', warm);
    const jump = document.querySelector(`.case-jumps a[href="${anchor}"]`);
    jump.addEventListener('click', warm);
    if (location.hash === anchor) warm();

    // Preserve the first click if the viewer is still arriving over a slow connection.
    if (selector === '.pouch-models') {
      let opening = false;
      area.addEventListener('click', async event => {
        const button = event.target.closest('[data-pouch-inspect]');
        if (loaded || !button) return;
        if (opening) return;
        opening = true;
        button.setAttribute('aria-busy', 'true');
        try {
          await load();
          button.click();
        } catch {
          location.assign(`assets/solo-${button.dataset.pouchInspect}-front-master.webp`);
        } finally {
          button.removeAttribute('aria-busy');
          opening = false;
        }
      }, true);
    }
  }
}

function initWechatContact() {
  const trigger = document.querySelector('.wechat-trigger');
  const dialog = document.querySelector('#wechat-contact');
  const image = dialog.querySelector('img');
  trigger.addEventListener('click', () => {
    if (!image.hasAttribute('src')) image.src = '../assets/wechat.webp';
    dialog.showModal();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
  dialog.addEventListener('close', () => trigger.focus({ preventScroll: true }));
}

prepareBagGallery();
initFeaturedProjects();
initPageNavigation();
initShowcaseScripts();
initWechatContact();
