const designs=[
 [3,'米白单花','放大一朵蓝白花，让花瓣穿过左侧与底边。'],
 [0,'满版花纹','重复的蓝白花之间，穿插小尺度方孔圆纹。'],
 [1,'竹影','竹枝从右下向左上伸展，右侧留出蓝紫色空白。'],
 [2,'回旋','细小符号沿弧线汇集，在蓝色袋面上形成回环。'],
 [4,'深蓝肖像','用米白线条勾出侧脸与衣领，让织物底色参与人物造型。'],
 [5,'方孔圆纹','三枚不同大小的圆纹沿对角线排列。']
];
const stage = document.querySelector('.stage');
const rail = stage.querySelector('.rail');
const total = designs.length;
const slots = designs.map(([asset, title]) => {
  const slot = document.createElement('div');
  slot.className = 'slot';
  const image = new Image();
  image.src = 'assets/bag' + asset + '.webp';
  image.alt = title;
  image.draggable = false;
  slot.append(image);
  rail.append(slot);
  return slot;
});

let position = 0;
let selected = -1;
let drag = null;
let frame = 0;
let spacing = 1;

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
let swingAngle = 0;
let swingSpeed = 0;
let swingFrame = 0;
let swingTime = 0;
function swing(now) {
  const dt = Math.min(0.032, (now - swingTime) / 1000);
  swingTime = now;
  swingSpeed += (-145 * swingAngle - 10 * swingSpeed) * dt;
  swingAngle += swingSpeed * dt;
  if (lessMotion.matches || Math.abs(swingAngle) + Math.abs(swingSpeed) < 0.045) {
    swingAngle = swingSpeed = swingFrame = 0;
  } else {
    swingFrame = requestAnimationFrame(swing);
  }
  rail.style.setProperty('--sway', swingAngle + 'deg');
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
  const center = Math.round(position);
  const index = ((center % total) + total) % total;
  slots.forEach((slot, i) => {
    let offset = (i - position) % total;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;
    slot.style.transform = 'translateX(' + offset * spacing + 'px)';
    const distance = Math.abs(offset);
    const neighborOpacity = 1 - Math.min(1, distance) * 0.47;
    slot.style.opacity = neighborOpacity * Math.max(0, Math.min(1, 2 - distance));
    slot.setAttribute('aria-hidden', String(i !== index));
  });
  if (selected !== index) {
    selected = index;
    document.querySelector('#name').textContent = designs[index][1];
    document.querySelector('#desc').textContent = designs[index][2];
    document.querySelector('#count').textContent = (index + 1) + ' / ' + total;
  }
}

function snap(target) {
  cancelAnimationFrame(frame);
  const origin = position;
  if (origin === target || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    paint(target);
    return;
  }
  const start = performance.now();
  function advance(now) {
    const t = Math.min(1, (now - start) / 280);
    paint(target + (origin - target) * (1 - t) ** 3);
    if (t < 1) frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
}

function measure() {
  spacing = Math.max(1, stage.clientWidth * Number(getComputedStyle(stage).getPropertyValue('--spacing')));
  paint(position);
}
measure();
new ResizeObserver(measure).observe(stage);

stage.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || drag) return;
  cancelAnimationFrame(frame);
  drag = {id:event.pointerId, x:event.clientX, origin:position};
  stage.setPointerCapture(event.pointerId);
};
stage.onpointermove = event => {
  if (drag && drag.id === event.pointerId) paint(drag.origin + (drag.x - event.clientX) / spacing);
};
function finish(event) {
  if (!drag || drag.id !== event.pointerId) return;
  if (event.type === 'pointerup') paint(drag.origin + (drag.x - event.clientX) / spacing);
  drag = null;
  snap(Math.round(position));
}
stage.onpointerup = finish;
stage.onpointercancel = finish;
stage.onlostpointercapture = finish;
stage.onkeydown = event => {
  if (drag || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  snap(Math.round(position) + (event.key === 'ArrowLeft' ? -1 : 1));
};
document.querySelectorAll('[data-bag-step]').forEach(button => {
  button.addEventListener('click', () => {
    if (drag) return;
    snap(Math.round(position) + Number(button.dataset.bagStep));
  });
});

const hero = document.querySelector('.hero');
const projectButtons = [...hero.querySelectorAll('.hero-picker [aria-pressed]')];
const featuredProjects = [
  ['wangye', 'WANGYE', '包袋概念设计 · 场景效果图', '#concept', '让角色纹样，走入日常。'],
  ['solo', 'SOLO', '咖啡包装设计 · 场景效果图', '#solo', '从一袋咖啡，到每一杯日常。']
];
const caseLink = hero.querySelector('.cta');
const heroImages = [...hero.querySelectorAll('.hero-images i')];
function selectProject(index) {
  const [project, title, subtitle, target, description] = featuredProjects[index];
  hero.dataset.project = project;
  heroImages.forEach((image, i) => image.classList.toggle('shown', i === index));
  hero.querySelector('.caption h2').textContent = title;
  hero.querySelector('.caption > p').textContent = subtitle;
  hero.querySelector('.hero-description').textContent = description;
  caseLink.setAttribute('href', target);
  projectButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}
projectButtons.forEach((button, i) => button.addEventListener('click', () => selectProject(i)));
selectProject(Math.max(0, featuredProjects.findIndex(project => project[0] === hero.dataset.project)));
function openCase(hash) {
  const section = document.getElementById(hash.slice(1));
  if (section instanceof HTMLDetailsElement) section.open = true;
}
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', () => openCase(link.hash));
});
window.addEventListener('hashchange', () => openCase(location.hash));
openCase(location.hash);

const chapters = document.querySelectorAll('.product-intro,.pattern-study,#collection .heading,#solo-title,.cups,#about h2');
const arrivals = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('chapter-arrival');
    arrivals.unobserve(entry.target);
  }
}, {threshold:0.04});
chapters.forEach(chapter => arrivals.observe(chapter));
const navigation = [...document.querySelectorAll('header nav a')]
  .filter(link => ['#concept', '#solo', '#about'].includes(link.hash))
  .map(link => ({link, section:document.getElementById(link.hash.slice(1))}));
let readingFrame = 0;
function updateReadingProgress() {
  readingFrame = 0;
  const available = document.documentElement.scrollHeight - innerHeight;
  document.documentElement.style.setProperty('--read', available > 0 ? Math.min(1, Math.max(0, scrollY / available)) : 1);
  const readingLine = document.querySelector('body > header').getBoundingClientRect().height + 32;
  let current = null;
  navigation.forEach(({link, section}) => {
    if (section.getBoundingClientRect().top <= readingLine) current = link;
  });
  // A short footer cannot reach the header, so recognise it at the end of the page.
  const about = navigation.find(({link}) => link.hash === '#about');
  if (about && scrollY >= available - 2 && about.section.getBoundingClientRect().top < innerHeight) current = about.link;
  navigation.forEach(({link}) => {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function scheduleReadingProgress() {
  if (!readingFrame) readingFrame = requestAnimationFrame(updateReadingProgress);
}
addEventListener('scroll', scheduleReadingProgress, {passive:true});
addEventListener('resize', scheduleReadingProgress);
new ResizeObserver(scheduleReadingProgress).observe(document.body);
scheduleReadingProgress();

// Measure stationary containers so moving artwork never feeds back into its scroll position.
function enablePortfolioParallax() {
  const scenes = new Map();
  function layer(container, selector, travel) {
    document.querySelectorAll(container).forEach(scene => {
      const items = scenes.get(scene) || [];
      scene.querySelectorAll(selector).forEach(node => {
        items.push({node, travel});
        node.classList.add('depth-layer');
      });
      scenes.set(scene, items);
    });
  }
  layer('.hero', '.hero-images', 65);
  layer('.product-feature', 'img', 23);
  layer('.study figure', 'img', 10);
  layer('.stage', '.rail', 12);
  layer('#solo .project-cover', 'img', 15);
  layer('.solo-study figure', 'img', 8);
  layer('.cup-track', 'figure', 8);
  layer('footer', 'small,h2', 10);

  const active = new Set();
  let pending = 0;
  function draw() {
    pending = 0;
    const height = window.innerHeight;
    const scale = window.innerWidth <= 700 ? 0.52 : 1;
    const visible = Array.from(active, scene => {
      const rect = scene.getBoundingClientRect();
      const progress = (height - rect.height - 2 * rect.top) / (height + rect.height);
      return [scene, Math.max(-1, Math.min(1, progress))];
    });
    for (const [scene, progress] of visible) {
      for (const {node, travel} of scenes.get(scene)) {
        node.style.setProperty('--depth-y', (progress * travel * scale).toFixed(2) + 'px');
      }
    }
  }
  function scheduleDepth() {
    if (!lessMotion.matches && !pending) pending = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) active.add(entry.target);
      else active.delete(entry.target);
    }
    scheduleDepth();
  }, {rootMargin:'100px 0px'});
  scenes.forEach((items, scene) => observer.observe(scene));
  addEventListener('scroll', scheduleDepth, {passive:true});
  addEventListener('resize', scheduleDepth);
  lessMotion.addEventListener('change', scheduleDepth);
}
enablePortfolioParallax();
