(function () {
  'use strict';

  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-toggle');
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

  function isDark() {
    return root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches;
  }

  function updateThemeButton() {
    const label = isDark() ? 'Switch to light theme' : 'Switch to dark theme';
    themeButton.setAttribute('aria-label', label);
    themeButton.setAttribute('title', label);
    themeButton.setAttribute('aria-pressed', String(isDark()));
  }

  if (themeButton) {
    themeButton.hidden = false;
    updateThemeButton();
    themeButton.addEventListener('click', function () {
      const theme = isDark() ? 'light' : 'dark';
      root.dataset.theme = theme;
      try {
        localStorage.setItem('color-theme', theme);
      } catch (error) {
        // The theme still changes when browser storage is unavailable.
      }
      updateThemeButton();
    });
    systemTheme.addEventListener('change', updateThemeButton);
  }

  document.querySelectorAll('.tldr-toggle').forEach(function (button) {
    const summary = document.getElementById(button.getAttribute('aria-controls'));
    if (!summary) return;
    button.addEventListener('click', function () {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      summary.hidden = !open;
    });
  });

  // Research map: a looping ascent. The line is a prolate cycloid on a rising baseline, so every loop
  // (one round of improvement) starts higher than the last; loop tops sit under the four stops.
  const ascent = document.querySelector('.ascent');
  if (ascent) {
    const NS = 'http://www.w3.org/2000/svg';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrow = window.matchMedia('(max-width: 600px)');
    const stops = Array.from(ascent.querySelectorAll('.ascent-stop'));
    const svg = ascent.querySelector('.ascent-svg');
    const TAU = 2 * Math.PI;
    let settled = false, lastWidth = 0;
    const el = function (tag, attrs, parent) {
      const node = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
      if (parent) parent.appendChild(node);
      return node;
    };

    const draw = function () {
      lastWidth = ascent.clientWidth;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const n = stops.length, vertical = narrow.matches;
      let width, height, curve, t0;
      if (!vertical) {
        // Loops under the column centers; a and b are the horizontal and vertical loop radii.
        const centers = stops.map(function (s) { return s.offsetLeft + s.offsetWidth / 2; });
        const x0 = centers[0], step = (centers[n - 1] - x0) / (n - 1);
        const a = Math.max(step / TAU * 2.4, 30), b = 26, rise = 26;
        width = ascent.clientWidth;
        height = (n - 1) * rise + rise / 2 + 2 * b + 30;
        const base = height - rise / 2 - b - 6;
        curve = function (t) { return [x0 + step * t / TAU - a * Math.sin(t), base - rise * t / TAU - b * Math.cos(t)]; };
        t0 = -0.85 * Math.PI;
      } else {
        // Phones: the line runs down the left edge and loops out toward each stop's title.
        const ys = stops.map(function (s) { const h = s.querySelector('h3'); return h.offsetTop + h.offsetHeight / 2; });
        const y0 = ys[0], step = (ys[n - 1] - y0) / (n - 1);
        const a = Math.max(step / TAU * 1.8, 22), b = 17, xc = 27;
        width = 56;
        height = ascent.querySelector('.ascent-stops').offsetHeight;
        curve = function (t) { return [xc + b * Math.cos(t), y0 + step * t / TAU - a * Math.sin(t)]; };
        t0 = -Math.PI / 2;
      }
      svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      svg.setAttribute('height', height);
      if (vertical) svg.setAttribute('width', width); else svg.removeAttribute('width');

      const t1 = TAU * (n - 1), steps = Math.ceil((t1 - t0) / TAU * 90);
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const p = curve(t0 + (t1 - t0) * i / steps);
        d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      }
      const defs = el('defs', {}, svg);
      const grad = el('linearGradient', { id: 'ascent-gradient', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: vertical ? 0 : width, y2: vertical ? height : 0 }, defs);
      el('stop', { offset: 0, style: 'stop-color: var(--accent); stop-opacity: .22' }, grad);
      el('stop', { offset: 1, style: 'stop-color: var(--accent); stop-opacity: 1' }, grad);

      const pins = stops.map(function (s, k) { return curve(TAU * k); });
      const leaders = vertical ? [] : pins.map(function (p) { return el('line', { class: 'ascent-leader', x1: p[0], x2: p[0], y1: 2, y2: p[1] - 10 }, svg); });
      const path = el('path', { class: 'ascent-path', d: d, stroke: 'url(#ascent-gradient)' }, svg);
      path.style.setProperty('--len', Math.ceil(path.getTotalLength()) + 'px');
      const last = pins[n - 1];
      el('circle', { class: 'ascent-ring', cx: last[0], cy: last[1], r: 7 }, svg);
      const pinNodes = pins.map(function (p, k) {
        const c = el('circle', { class: 'ascent-pin', cx: p[0], cy: p[1], r: k === n - 1 ? 6.5 : 5 }, svg);
        c.style.setProperty('--i', k);
        return c;
      });
      if (!reduce) {
        const dot = el('circle', { class: 'ascent-dot', r: 3.2 }, svg);
        const motion = el('animateMotion', { dur: '11s', repeatCount: 'indefinite', begin: 'indefinite', path: d }, dot);
        if (settled && motion.beginElement) motion.beginElement();
        ascent._motion = motion;
      }
      stops.forEach(function (s, k) {
        s.onmouseenter = function () { pinNodes[k].classList.add('is-active'); if (leaders[k]) leaders[k].classList.add('is-active'); };
        s.onmouseleave = function () { pinNodes[k].classList.remove('is-active'); if (leaders[k]) leaders[k].classList.remove('is-active'); };
      });
    };

    const reveal = function () {
      ascent.classList.add('is-in');
      setTimeout(function () {
        settled = true;
        ascent.classList.add('is-settled');
        if (ascent._motion && ascent._motion.beginElement) ascent._motion.beginElement();
      }, reduce ? 0 : 2800);
    };
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    if ('IntersectionObserver' in window && !reduce) {
      const io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { reveal(); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(ascent);
    } else {
      reveal();
    }
    let resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (ascent.clientWidth !== lastWidth) draw(); }, 150);
    });
  }

  const year = document.getElementById('copyright-year');
  if (year) year.textContent = String(new Date().getFullYear());
}());
