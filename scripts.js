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

  // Profile photos: dots below, click the photo for the next one, and advance every 3 s. Auto-advance pauses while
  // a mouse is over the photos or they have keyboard focus, stops in background tabs, and is off for reduced motion.
  const photoCarousel = document.querySelector('.profile-carousel');
  const photoSlides = photoCarousel ? Array.from(photoCarousel.querySelectorAll('.carousel-slide')) : [];
  if (photoSlides.length > 1) {
    const frame = photoCarousel.querySelector('.carousel-frame');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dotsBox = document.createElement('div');
    dotsBox.className = 'carousel-dots';
    dotsBox.setAttribute('role', 'group');
    dotsBox.setAttribute('aria-label', 'Choose a photo');
    let current = 0, timer = null, hovered = false, focused = false;
    const show = function (k) {
      current = (k + photoSlides.length) % photoSlides.length;
      photoSlides.forEach(function (img, i) {
        img.classList.toggle('is-current', i === current);
        img.setAttribute('aria-hidden', String(i !== current));
      });
      dots.forEach(function (dot, i) { dot.setAttribute('aria-current', String(i === current)); });
    };
    const restart = function () {
      clearInterval(timer);
      timer = null;
      if (!still && !hovered && !focused && !document.hidden) timer = setInterval(function () { show(current + 1); }, 3000);
    };
    const dots = photoSlides.map(function (img, i) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + photoSlides.length);
      dot.addEventListener('click', function () { show(i); restart(); });
      dotsBox.appendChild(dot);
      return dot;
    });
    photoCarousel.appendChild(dotsBox);
    frame.setAttribute('role', 'button');
    frame.setAttribute('tabindex', '0');
    frame.setAttribute('aria-label', 'Next photo');
    frame.addEventListener('click', function () { show(current + 1); restart(); });
    frame.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(current + 1); restart(); }
    });
    photoCarousel.addEventListener('pointerenter', function (event) { if (event.pointerType === 'mouse') { hovered = true; restart(); } });
    photoCarousel.addEventListener('pointerleave', function (event) { if (event.pointerType === 'mouse') { hovered = false; restart(); } });
    photoCarousel.addEventListener('focusin', function () { focused = true; restart(); });
    photoCarousel.addEventListener('focusout', function (event) {
      if (!photoCarousel.contains(event.relatedTarget)) { focused = false; restart(); }
    });
    document.addEventListener('visibilitychange', restart);
    show(0);
    restart();
  }

  // Publication topic tabs: show only the papers tagged with the chosen topic (data-topics on each item).
  const topicBar = document.querySelector('.publication-topics');
  if (topicBar) {
    const topicTabs = Array.from(topicBar.querySelectorAll('.topic-tab'));
    const papers = Array.from(document.querySelectorAll('.publications li[data-topics]'));
    const morePapers = document.querySelector('.more-publications');
    const showTopic = function (topic) {
      topicTabs.forEach(function (tab) { tab.setAttribute('aria-pressed', String(tab.dataset.topic === topic)); });
      papers.forEach(function (li) { li.hidden = topic !== 'all' && li.dataset.topics.split(' ').indexOf(topic) < 0; });
      if (morePapers) morePapers.hidden = !morePapers.querySelector('li[data-topics]:not([hidden])');
    };
    topicTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { showTopic(tab.dataset.topic); });
    });
    // Reveal linked papers even when a topic filter or the preparation toggle hides them.
    const revealPaper = function (target) {
      if (!target || !target.matches('li[data-topics]')) return;
      if (target.hidden) showTopic('all');
      const details = target.closest('details');
      if (details) details.open = true;
    };
    document.addEventListener('click', function (event) {
      const link = event.target.closest('a[href^="#"]');
      const target = link && document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
      revealPaper(target);
    });
    const revealHash = function () {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      revealPaper(target);
      if (target && target.matches('li[data-topics]')) target.scrollIntoView({ block: 'start' });
    };
    window.addEventListener('hashchange', revealHash);
    topicBar.hidden = false;
    revealHash();
  }

  // Research intro: each part has a brief and a full wording; the button switches all of them at once.
  const introToggle = document.querySelector('.intro-toggle');
  if (introToggle) {
    const briefs = document.querySelectorAll('.intro-brief');
    const fulls = document.querySelectorAll('.intro-full');
    introToggle.hidden = false;
    introToggle.addEventListener('click', function () {
      const expand = introToggle.getAttribute('aria-expanded') !== 'true';
      briefs.forEach(function (node) { node.hidden = expand; });
      fulls.forEach(function (node) { node.hidden = !expand; });
      introToggle.setAttribute('aria-expanded', String(expand));
      introToggle.textContent = expand ? 'Show the shorter version' : 'Read the longer version';
      if (!expand) introToggle.scrollIntoView({ block: 'nearest' });
    });
  }

  // Research map: a looping ascent. The line is a prolate cycloid on a rising baseline, so every loop
  // (one round of improvement) starts higher than the last; loop tops sit under the four stops.
  // Shading deepens stage by stage, and short phrases (data-via on the figure) run along the line.
  const ascent = document.querySelector('.ascent');
  if (ascent) {
    const NS = 'http://www.w3.org/2000/svg';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrow = window.matchMedia('(max-width: 600px)');
    const stops = Array.from(ascent.querySelectorAll('.ascent-stop'));
    const via = (ascent.getAttribute('data-via') || '').split('|').filter(Boolean);
    const svg = ascent.querySelector('.ascent-svg');
    const TAU = 2 * Math.PI;
    let settled = false, lastWidth = 0;
    const el = function (tag, attrs, parent) {
      const node = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
      if (parent) parent.appendChild(node);
      return node;
    };
    const toD = function (list) {
      return list.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    };
    const gradient = function (parent, tag, attrs, stopsList) {
      const g = el(tag, attrs, parent);
      stopsList.forEach(function (s) { el('stop', { offset: s[0], style: 'stop-color: var(--accent); stop-opacity: ' + s[1] }, g); });
      return g;
    };
    // Where segment pq crosses segment rs, if it does.
    const cross = function (p, q, r, s) {
      const d1x = q[0] - p[0], d1y = q[1] - p[1], d2x = s[0] - r[0], d2y = s[1] - r[1];
      const den = d1x * d2y - d1y * d2x;
      if (Math.abs(den) < 1e-9) return null;
      const wx = r[0] - p[0], wy = r[1] - p[1];
      const u = (wx * d2y - wy * d2x) / den, v = (wx * d1y - wy * d1x) / den;
      return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [p[0] + u * d1x, p[1] + u * d1y] : null;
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
        const a = Math.max(step / TAU * 2.4, 30), b = 26, rise = 26, below = 30;
        width = ascent.clientWidth;
        height = (n - 1) * rise + rise / 2 + 2 * b + 30 + below;
        const base = height - below - rise / 2 - b - 6;
        curve = function (t) { return [x0 + step * t / TAU - a * Math.sin(t), base - rise * t / TAU - b * Math.cos(t)]; };
        t0 = -0.85 * Math.PI;
      } else {
        // Phones: the line runs down the left edge and loops out toward each stop's title.
        // Measure each title from the top of the map. Until the map is revealed the stops carry a slide-in
        // transform, which makes each stop its title's offsetParent, so h3.offsetTop alone would read the same
        // small value for every stop and collapse the line into one loop. Comparing the title's box with its
        // stop's box cancels the transform; the stop's own offsetTop is measured from .ascent.
        const ys = stops.map(function (s) {
          const h = s.querySelector('h3');
          return s.offsetTop + (h.getBoundingClientRect().top - s.getBoundingClientRect().top) + h.offsetHeight / 2;
        });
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

      const t1 = TAU * (n - 1), count = Math.ceil((t1 - t0) / TAU * 90), ts = [], pts = [];
      for (let i = 0; i <= count; i++) { const t = t0 + (t1 - t0) * i / count; ts.push(t); pts.push(curve(t)); }
      const d = toD(pts);
      const pins = stops.map(function (s, k) { return curve(TAU * k); });
      const last = pins[n - 1];

      const defs = el('defs', {}, svg);
      gradient(defs, 'linearGradient', { id: 'ascent-gradient', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: vertical ? 0 : width, y2: vertical ? height : 0 }, [[0, .22], [1, 1]]);
      gradient(defs, 'radialGradient', { id: 'ascent-glow' }, [[0, .3], [1, 0]]);

      if (!vertical) {
        // Shaded ground under the line's lower edge; it reads lighter on the left because the line starts low.
        const bins = [];
        pts.forEach(function (p) { const k = Math.round(p[0] / 3); bins[k] = bins[k] === undefined ? p[1] : Math.max(bins[k], p[1]); });
        let env = [];
        bins.forEach(function (y, k) { if (y !== undefined) env.push([k * 3, y]); });
        env = env.map(function (p, i) {
          const w = env.slice(Math.max(0, i - 5), i + 6);
          return [p[0], w.reduce(function (s, q) { return s + q[1]; }, 0) / w.length];
        });
        const top = Math.min.apply(null, env.map(function (p) { return p[1]; }));
        gradient(defs, 'linearGradient', { id: 'ascent-area', gradientUnits: 'userSpaceOnUse', x1: 0, y1: top, x2: 0, y2: height }, [[0, .17], [.5, .05], [1, 0]]);
        const soft = el('filter', { id: 'ascent-soft', x: '-10%', y: '-30%', width: '120%', height: '160%' }, defs);
        el('feGaussianBlur', { stdDeviation: 6 }, soft);
        const ground = [[env[0][0], height]].concat(env, [[env[env.length - 1][0], height]]);
        el('path', { class: 'ascent-shade ascent-area', d: toD(ground) + 'Z', fill: 'url(#ascent-area)', filter: 'url(#ascent-soft)' }, svg);
        // Two faint echoes of the line below it.
        [[12, .22], [24, .11]].forEach(function (e) {
          el('path', { class: 'ascent-shade ascent-echo', d: d, transform: 'translate(0 ' + e[0] + ')', 'stroke-opacity': e[1] }, svg);
        });
      }

      // Fill each closed loop, a shade deeper each round.
      for (let k = 0; k < n - 1; k++) {
        let best = null;
        const idx = [];
        ts.forEach(function (t, i) { if (t >= TAU * k - Math.PI && t <= TAU * k + Math.PI && i < pts.length - 1) idx.push(i); });
        for (let x = 0; x < idx.length; x++) {
          for (let y = x + 2; y < idx.length; y++) {
            const i = idx[x], jj = idx[y], hit = cross(pts[i], pts[i + 1], pts[jj], pts[jj + 1]);
            if (hit && (!best || jj - i < best[1] - best[0])) best = [i, jj, hit];
          }
        }
        if (best) {
          const loop = [best[2]].concat(pts.slice(best[0] + 1, best[1] + 1), [best[2]]);
          el('path', { class: 'ascent-shade ascent-loop', d: toD(loop) + 'Z', 'fill-opacity': (.08 + .07 * k).toFixed(2) }, svg);
        }
      }

      const leaders = vertical ? [] : pins.map(function (p, k) {
        return el('line', { class: 'ascent-leader', x1: p[0], x2: p[0], y1: 2, y2: p[1] - 11, 'stroke-opacity': (.24 + .14 * k).toFixed(2) }, svg);
      });
      el('circle', { class: 'ascent-shade ascent-glow', cx: last[0], cy: last[1], r: 30, fill: 'url(#ascent-glow)' }, svg);
      const path = el('path', { class: 'ascent-path', d: d, stroke: 'url(#ascent-gradient)' }, svg);
      path.style.setProperty('--len', Math.ceil(path.getTotalLength()) + 'px');

      // Phrases along the line, centered on the valley between two loops.
      if (!vertical) {
        via.slice(0, n - 1).forEach(function (phrase, k) {
          const mid = TAU * k + Math.PI, seg = [];
          for (let i = 0; i <= 40; i++) seg.push(curve(mid - 1.3 + 2.6 * i / 40));
          el('path', { id: 'ascent-via-' + k, d: toD(seg) }, defs);
          const text = el('text', { class: 'ascent-via', dy: -7 }, svg);
          text.style.setProperty('--i', k);
          text.style.setProperty('--shade', (.55 + .2 * k).toFixed(2));
          // The last phrase leads into the goal, where only half a loop follows, so it can sit further right
          // and clear the loop on its left.
          const tp = el('textPath', { href: '#ascent-via-' + k, startOffset: k === n - 2 ? '57%' : '50%', 'text-anchor': 'middle' }, text);
          tp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#ascent-via-' + k);
          tp.textContent = phrase;
        });
      }

      el('circle', { class: 'ascent-ring', cx: last[0], cy: last[1], r: 7 }, svg);
      const pinNodes = pins.map(function (p, k) {
        const g = el('g', { class: 'ascent-pin' }, svg);
        g.style.setProperty('--i', k);
        const r = k === n - 1 ? 6.5 : 5;
        el('circle', { class: 'ascent-halo', cx: p[0], cy: p[1], r: r + 2.5 }, g);
        if (k === 0) el('circle', { class: 'ascent-core ascent-core--ring', cx: p[0], cy: p[1], r: r - 1 }, g);
        else el('circle', { class: 'ascent-core', cx: p[0], cy: p[1], r: r, 'fill-opacity': k === n - 1 ? 1 : (.3 + .3 * k).toFixed(2) }, g);
        return g;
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
      ascent._pins = pinNodes;
      ascent._leaders = leaders;
      applyFocus();
    };

    // Direction headlines in the research intro highlight their stop (by data-stop index) in the map.
    let focus = -1;
    const directions = Array.from(document.querySelectorAll('.direction'));
    const applyFocus = function () {
      ascent.classList.toggle('has-focus', focus >= 0);
      stops.forEach(function (s, k) { s.classList.toggle('is-focus', k === focus); });
      (ascent._pins || []).forEach(function (p, k) { p.classList.toggle('is-focus', k === focus); });
      (ascent._leaders || []).forEach(function (l, k) { l.classList.toggle('is-focus', k === focus); });
      directions.forEach(function (d) { d.setAttribute('aria-pressed', String(Number(d.dataset.stop) === focus)); });
    };
    directions.forEach(function (d) {
      d.addEventListener('click', function () {
        const k = Number(d.dataset.stop);
        focus = focus === k ? -1 : k;
        applyFocus();
        if (focus >= 0) {
          const box = ascent.getBoundingClientRect();
          if (box.top < 0 || box.bottom > window.innerHeight) ascent.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
        }
      });
    });
    const hint = document.querySelector('.directions-hint');
    if (hint && directions.length) hint.hidden = false;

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
