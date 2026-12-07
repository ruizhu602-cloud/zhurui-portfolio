(() => {
  'use strict';

  const links = [...document.querySelectorAll('.site-nav a[href^="#"]')];
  const targets = links.map(link => document.getElementById(link.hash.slice(1)));
  const topbar = document.querySelector('.site-header');
  let current = links[0];
  let scheduled = false;

  function updateLocation() {
    scheduled = false;
    const guideLine = Math.max(topbar.offsetHeight + 28, window.innerHeight * .23);
    let active = links[0];
    targets.forEach((target, index) => {
      if (target.getBoundingClientRect().top <= guideLine) active = links[index];
    });
    if (document.documentElement.scrollHeight - window.innerHeight - window.scrollY <= 2) {
      active = links.find(link => link.hash === window.location.hash) ?? links.at(-1);
    }
    if (active === current) return;
    current.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'location');
    current = active;
  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateLocation);
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  updateLocation();
})();
