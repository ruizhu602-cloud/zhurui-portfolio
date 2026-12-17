(() => {
  'use strict';

  const from = new URLSearchParams(location.search).get('from');
  const backLink = document.querySelector('[data-back-from]');
  if (backLink && from === backLink.dataset.backFrom) {
    const { backHref, backLabel } = backLink.dataset;
    backLink.setAttribute('href', backHref);
    backLink.setAttribute('aria-label', backLabel);
    const footerLink = document.querySelector('[data-back-footer]');
    if (footerLink) {
      footerLink.setAttribute('href', backHref);
      footerLink.textContent = backLabel;
    }
  }

  const resumeBack = document.querySelector('[data-resume-back]');
  if (resumeBack) {
    const parents = new Map([
      ['about', ['about.html', '返回关于朱睿']],
      ['about-contact', ['about.html#contact', '返回关于页联系与下载']],
      ['archive', ['works.html', '返回更多作品']],
      ['patterns', ['patterns.html', '返回王也纹样重绘']],
      ['wangye', ['cases/wangye.html', '返回王也案例']],
      ['solo', ['cases/solo.html', '返回 SOLO 案例']],
      ['muyun', ['cases/muyun.html', '返回牧云小羊案例']],
      ['pilot', ['cases/pilot.html', '返回云端飞行员案例']],
      ['forreal', ['cases/forreal.html', '返回敷尔佳案例']],
      ['great-cold', ['cases/great-cold.html', '返回大寒案例']],
      ['call-your-name', ['cases/call-your-name.html', '返回 CALL YOUR NAME 案例']],
      ['me-myself-and-i', ['cases/me-myself-and-i.html', '返回个人杂志案例']],
    ]);
    const parent = parents.get(from);
    if (parent) {
      resumeBack.setAttribute('href', parent[0]);
      resumeBack.setAttribute('aria-label', parent[1]);
    }
  }

  const copyStatus = document.querySelector('[data-copy-status]');
  if (copyStatus && navigator.clipboard?.writeText) {
    for (const button of document.querySelectorAll('[data-copy-contact]')) {
      const value = document.getElementById(button.dataset.copyContact);
      const name = button.dataset.copyName;
      button.hidden = false;
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(value.textContent.trim());
          button.textContent = '已复制';
          copyStatus.textContent = `${name}已复制。`;
        } catch {
          const range = document.createRange();
          range.selectNodeContents(value);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          button.textContent = '已选中';
          copyStatus.textContent = `${name}已选中，可以手动复制。`;
        }
      });
      button.addEventListener('blur', () => {
        button.textContent = `复制${name}`;
        copyStatus.textContent = '';
      });
    }
  }

  const evidence = document.querySelectorAll('.recruit-drawings, .recruit-related-grid');
  if (evidence.length && 'IntersectionObserver' in window &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const arrivals = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('work-arriving');
        observer.unobserve(entry.target);
      }
    }, { threshold: .15 });
    evidence.forEach(section => arrivals.observe(section));
  }

  const pilotVideos = [...document.querySelectorAll('.pilot-frame video')];
  pilotVideos.forEach(video => {
    const button = video.closest('figure').querySelector('.pilot-play');
    const title = video.getAttribute('aria-label');

    function updatePlaybackLabel() {
      const action = video.ended ? '重播' : video.paused ? '播放' : '暂停';
      button.textContent = action;
      button.setAttribute('aria-label', action + title);
    }

    button.addEventListener('click', () => {
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    });
    video.addEventListener('play', () => {
      pilotVideos.filter(other => other !== video && !other.paused).forEach(other => other.pause());
      updatePlaybackLabel();
    });
    video.addEventListener('pause', updatePlaybackLabel);
    video.addEventListener('ended', updatePlaybackLabel);
    video.controls = false;
    button.hidden = false;
    updatePlaybackLabel();
  });

  const preview = document.querySelector('video[data-play-preview]');
  if (preview && 'IntersectionObserver' in window && !navigator.connection?.saveData &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const previewObserver = new IntersectionObserver(([entry], observer) => {
      if (entry.intersectionRatio < .65) return;
      observer.disconnect();
      if (preview.paused && preview.currentTime === 0) preview.play().catch(() => {});
    }, { threshold: .65 });
    previewObserver.observe(preview);
  }

  const filters = [...document.querySelectorAll('[data-filter]')];
  const items = [...document.querySelectorAll('.work-item')];
  const status = document.querySelector('[data-filter-summary]');
  if (filters.length && items.length) {
    document.querySelector('[data-work-filters]')?.removeAttribute('hidden');
    const categories = new Map(filters.map(button => [button.dataset.filter, button]));
    function applyFilter(category) {
      if (!categories.has(category)) category = 'all';
      filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
      let count = 0;
      items.forEach(item => {
        item.hidden = category !== 'all' && !item.dataset.category.split(' ').includes(category);
        if (item.hidden) item.querySelector('video')?.pause();
        else count++;
      });
      if (status) status.textContent = `${categories.get(category).textContent}，显示 ${count} 项作品`;
    }
    const currentCategory = () => new URLSearchParams(location.search).get('category') || 'all';
    filters.forEach(button => button.addEventListener('click', () => {
      const category = button.dataset.filter;
      applyFilter(category);
      const url = new URL(location.href);
      if (category === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', category);
      if (url.href !== location.href) {
        try { history.pushState(null, '', url); } catch (error) {
          if (location.protocol !== 'file:' || error.name !== 'SecurityError') throw error;
        }
      }
    }));
    window.addEventListener('popstate', () => applyFilter(currentCategory()));
    applyFilter(currentCategory());
  }

  const zoomImages = [...document.querySelectorAll('img[data-zoom]')];
  if (!zoomImages.length || typeof HTMLDialogElement === 'undefined') return;
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return;
  dialog.className = 'lightbox';
  dialog.setAttribute('aria-label', '作品大图');

  const top = document.createElement('div');
  top.className = 'lightbox-top';
  const caption = document.createElement('p');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '关闭';
  const enlarged = document.createElement('img');
  top.append(caption, close);
  dialog.append(top, enlarged);
  document.body.append(dialog);

  let trigger = null;
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom
    ) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('modal-open');
    enlarged.removeAttribute('src');
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  });

  zoomImages.forEach(image => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', '放大：' + image.alt);
    button.setAttribute('aria-haspopup', 'dialog');
    image.before(button);
    button.append(image);
    button.addEventListener('click', () => {
      trigger = button;
      caption.textContent = image.closest('figure')?.querySelector('figcaption')?.textContent || image.alt;
      enlarged.alt = image.alt;
      enlarged.src = image.dataset.zoom || image.currentSrc || image.src;
      dialog.showModal();
      document.documentElement.classList.add('modal-open');
      close.focus();
    });
  });
})();
