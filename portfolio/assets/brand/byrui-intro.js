/**
 * byrui.cn · #39 尺规蓝点（舒展版）×「网格尺规」开场动画 · 正式版（舒缓 2.4s）
 * - 仅在首页首次进入当前会话时播放一次（sessionStorage）
 * - 自动跳过：深链接（非首页路径或带 #hash）、prefers-reduced-motion
 * - 调试重播：在 URL 后加 ?replay_intro=1 可强制重播
 */
(function () {
  const SPEED = 1.35; // 舒缓档 (~2.4s)
  const STORAGE_KEY = "byrui_intro_played_v1";

  const params = new URLSearchParams(window.location.search);
  const forceReplay = params.get("replay_intro") === "1";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isHomePath = /^(?:\/|.*\/portfolio\/)(?:index\.html)?$/.test(window.location.pathname);
  const hasHash = Boolean(window.location.hash);

  let alreadyPlayed = false;
  try {
    alreadyPlayed = sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch (_) {}

  if (reducedMotion || !isHomePath || (!forceReplay && (hasHash || alreadyPlayed))) return;

  // 立即锁定首帧状态，防止顶栏与正文在 DOMContentLoaded 前闪烁
  const root = document.documentElement;
  const activeClass = "byrui-intro-active";
  root.classList.add(activeClass);
  const startupTimeout = setTimeout(() => root.classList.remove(activeClass), 3200);

  function buildActorSVG(heightPx) {
    const w = (heightPx * 248) / 100;
    return `<svg width="${w}" height="${heightPx}" viewBox="0 0 248 100" fill="none" shape-rendering="geometricPrecision" aria-hidden="true">
      <line class="c39-grid-v" x1="14" y1="-16" x2="14" y2="116" stroke="#0066CC" stroke-width="1" vector-effect="non-scaling-stroke"/>
      <line class="c39-grid-h" x1="-14" y1="88" x2="262" y2="88" stroke="#0066CC" stroke-width="1" vector-effect="non-scaling-stroke"/>
      <line class="c39-grid-v2" x1="118" y1="12" x2="118" y2="104" stroke="#0066CC" stroke-width="1" vector-effect="non-scaling-stroke" stroke-dasharray="3 3"/>
      <rect class="c39-vbar" x="14" y="12" width="16" height="76" rx="8" fill="#1D1D1F"/>
      <path class="c39-arc" d="M 38 14 C 66 16 86 38 88 66 H 71 C 69 47 56 33 38 31 Z" fill="#1D1D1F"/>
      <rect class="c39-hbar" x="38" y="72" width="50" height="16" rx="8" fill="#1D1D1F"/>
      <circle class="c39-dot" cx="48" cy="54" r="9.5" fill="#0066CC"/>
      <g class="c39-word">
        <g transform="translate(118, 30) scale(0.64)" fill="#1D1D1F" fill-rule="evenodd">
          <path d="M 0 0 H 27 C 38.5 0 45.5 7.4 45.5 18.5 C 45.5 27.6 40.2 34.0 31.6 36.2 L 46.5 64 H 36.2 L 22.5 37.5 H 9.2 V 64 H 0 Z M 9.2 8.8 V 29.0 H 26.2 C 32.8 29.0 36.2 25.0 36.2 18.8 C 36.2 12.6 32.8 8.8 26.2 8.8 Z"/>
          <path transform="translate(74, 0)" d="M 0 0 H 9.2 V 38.8 C 9.2 49.0 14.8 55.2 24.0 55.2 C 33.2 55.2 38.8 49.0 38.8 38.8 V 0 H 48.0 V 39.2 C 48.0 55.0 38.2 64.6 24.0 64.6 C 9.8 64.6 0 55.0 0 39.2 Z"/>
          <path transform="translate(152, 0)" d="M 0 0 H 9.2 V 64 H 0 Z"/>
        </g>
      </g>
    </svg>`;
  }

  function runIntro() {
    clearTimeout(startupTimeout);
    if (!root.classList.contains(activeClass)) return;
    const headerBrand = document.querySelector(".byrui-brand-lockup");
    const headerSvg = headerBrand && headerBrand.querySelector("svg");
    const targetRect = headerSvg && headerSvg.getBoundingClientRect();
    if (!targetRect || !targetRect.width || !targetRect.height) {
      root.classList.remove(activeClass);
      return;
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch (_) {}

    const veil = document.createElement("div");
    veil.id = "byrui-intro-veil";
    veil.setAttribute("aria-hidden", "true");

    const actor = document.createElement("div");
    actor.id = "byrui-intro-actor";
    actor.setAttribute("aria-hidden", "true");

    document.body.appendChild(veil);
    document.body.appendChild(actor);

    const main = document.querySelector("main");
    const timers = [];
    const later = (action, delay) => timers.push(setTimeout(action, delay));
    const interruptOnKey = event => {
      if (event.key === "Tab" || event.key === "Escape") finish();
    };
    function finish() {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", interruptOnKey);
      window.removeEventListener("pointerdown", finish);
      window.removeEventListener("resize", finish);
      window.removeEventListener("pagehide", finish);
      root.classList.remove(activeClass);
      headerBrand.style.removeProperty("opacity");
      main?.style.removeProperty("opacity");
      main?.style.removeProperty("transform");
      actor.remove();
      veil.remove();
    }
    window.addEventListener("keydown", interruptOnKey);
    window.addEventListener("pointerdown", finish, { once: true });
    window.addEventListener("resize", finish, { once: true });
    window.addEventListener("pagehide", finish, { once: true });

    const isNarrow = window.innerWidth <= 650;
    const centerScale = isNarrow ? 2.0 : 2.5;
    const startW = targetRect.width * centerScale;
    const startH = targetRect.height * centerScale;
    const startX = Math.round((window.innerWidth - startW) / 2);
    const startY = Math.round((window.innerHeight - startH) / 2 - 16);

    // 原生大图 1:1 渲染（零放大模糊）
    actor.innerHTML = buildActorSVG(startH);
    actor.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(1)`;
    void actor.offsetWidth;

    const cleanDelay = Math.round(840 * SPEED);
    const glideDelay = Math.round(1100 * SPEED);
    const glideDur = Math.round(780 * SPEED);
    const veilDur = Math.round(620 * SPEED);

    later(() => {
      actor.classList.add("drawn");
    }, 40);

    later(() => {
      actor.classList.add("clean-guides");
    }, cleanDelay);

    later(() => {
      const dest = headerSvg.getBoundingClientRect();
      const endScale = dest.height / startH;
      actor.style.transition = `transform ${glideDur}ms cubic-bezier(0.32, 0.72, 0, 1)`;
      actor.style.transform = `translate3d(${dest.left}px, ${dest.top}px, 0) scale(${endScale})`;
      veil.style.transition = `opacity ${veilDur}ms cubic-bezier(0.32, 0.72, 0, 1)`;
      veil.classList.add("fade-out");
    }, glideDelay);

    // 滑行中段同步唤醒首页正文
    later(() => {
      if (main) {
        main.style.opacity = "1";
        main.style.transform = "none";
      }
    }, glideDelay + Math.round(110 * SPEED));

    // 无缝 140ms 透明叠化交接给顶栏真 Logo
    later(() => {
      headerBrand.style.opacity = "1";
      actor.style.transition = "opacity 140ms ease";
      actor.style.opacity = "0";
    }, glideDelay + glideDur);

    later(finish, glideDelay + glideDur + 170);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(runIntro, 50), { once: true });
  } else {
    setTimeout(runIntro, 50);
  }
})();
