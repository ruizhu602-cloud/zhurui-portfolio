(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('js-motion');
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // 1. Reading progress bar
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  // 2. Reveal on scroll (staggered among siblings)
  const revealSel = [
    'main > section > .shell > *', 'main > section.shell > *', '.featured-heading', '.featured article', '.catalog-heading', '.catalog-grid > li',
    '.case-heading', '.case-nav', '.section-head', '.facts', 'figure.media', '.gallery-grid > *', '.work-grid > article', '.editorial-pages > *',
    '.page-intro > *', '.contact-inner > *', '.contact-details'
  ].join(',');
  const items = $$(revealSel).filter(el => !el.closest('.hero') && !el.closest('dialog') && !el.matches('[hidden]'));
  const seen = new Set();
  items.forEach(el => {
    if (seen.has(el)) return;
    seen.add(el);
    if (el.parentElement && seen.has(el.parentElement) && el.parentElement.matches('figure,li,article')) return;
    const sibs = Array.from(el.parentElement.children).filter(c => seen.has(c) || items.includes(c));
    const idx = Math.max(0, sibs.indexOf(el));
    el.style.setProperty('--mv-delay', Math.min(idx, 4) * 90 + 'ms');
    el.classList.add('mv');
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('mv-in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
  $$('.mv').forEach(el => io.observe(el));

  // 3. Parallax (uses CSS `translate`, independent from reveal `transform`)
  const plx = [
    ['.hero-visual', -0.06, 22],
    ['.feature-cover', -0.05], ['.solo-cover-art', 0.05],
    ['.great-cold-media img:nth-child(1)', -0.07], ['.great-cold-media img:nth-child(2)', 0.03], ['.great-cold-media img:nth-child(3)', -0.1],
    ['.pilot-media', 0.04], ['.case-cover', -0.04],
      ];
  const targets = [];
  plx.forEach(([sel, k, max]) => $$(sel).forEach(el => { el.classList.add('mp'); targets.push({ el, k, max: max || 50 }); }));
  // case pages: gentle alternating drift on big media
  $$('.case-main figure.media, main figure.media').forEach((el, i) => {
    if (el.classList.contains('mp')) return;
    el.classList.add('mp');
    targets.push({ el, k: i % 2 ? 0.025 : -0.025, max: 40 });
  });

  // 4. Chapter indicator
  const chapters = [];
  const addCh = (el, label) => { if (el && label) chapters.push({ el, label: label.trim().replace(/\s+/g, ' ').slice(0, 14) }); };
  if (document.querySelector('.hero')) {
    addCh(document.querySelector('.hero'), '开头');
    addCh(document.getElementById('featured'), '精选项目');
    addCh(document.getElementById('project-index'), '项目目录');
    addCh(document.getElementById('contact'), '联系');
  } else {
    $$('main > section[id], main section.case-section[id], main section[id]').forEach(s => {
      if (chapters.some(c => c.el === s)) return;
      const h = s.querySelector('h2');
      if (h) addCh(s, h.textContent);
    });
  }
  let chapterEl = null, ring, num, name;
  if (chapters.length > 1) {
    chapterEl = document.createElement('div');
    chapterEl.className = 'chapter';
    chapterEl.setAttribute('aria-hidden', 'true');
    chapterEl.innerHTML = '<i class="chapter-ring"></i><b></b><span></span>';
    ring = chapterEl.querySelector('.chapter-ring'); num = chapterEl.querySelector('b'); name = chapterEl.querySelector('span');
    document.body.appendChild(chapterEl);
  }

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY, vh = window.innerHeight;
    const max = Math.max(1, root.scrollHeight - vh);
    bar.style.transform = 'scaleX(' + clamp(y / max).toFixed(4) + ')';
    const w = window.innerWidth;
    // desktop: moderate; tablet: light; phone: off (avoids covering text)
    const strength = w <= 650 ? 0 : w <= 900 ? 0.8 : 1.4;
    targets.forEach(({ el, k, max }) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const d = (r.top + r.height / 2) - vh / 2;
      el.style.translate = strength ? '0 ' + clamp(d * k * strength, -max * 0.6, max * 0.6).toFixed(1) + 'px' : '';
    });
    if (chapterEl) {
      let cur = 0;
      chapters.forEach((c, i) => { if (c.el.getBoundingClientRect().top <= vh * 0.4) cur = i; });
      const c = chapters[cur], top = c.el.getBoundingClientRect().top + y;
      const nextTop = chapters[cur + 1] ? chapters[cur + 1].el.getBoundingClientRect().top + y : root.scrollHeight;
      ring.style.setProperty('--p', (clamp((y + vh * 0.4 - top) / Math.max(1, nextTop - top)) * 100).toFixed(0));
      num.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(chapters.length).padStart(2, '0');
      name.textContent = c.label;
      chapterEl.classList.toggle('is-visible', y > 80);
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
