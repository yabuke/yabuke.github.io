/* Jiabao Wang — personal homepage. No dependencies. */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ------------------------------------------------------------------
   * Background: a slow "synaptic network" drawn on a canvas. Nodes and
   * edges are painted once to an offscreen layer; each frame only the
   * travelling pulses are redrawn (~30 fps).
   * ------------------------------------------------------------------ */
  function initNetwork() {
    var canvas = document.getElementById('bg');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var layer = document.createElement('canvas');
    var lctx = layer.getContext('2d');
    if (!lctx) return;

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var SPACING = 128; // roughly the distance between neighbouring nodes, in px
    var LINK_DIST = 190; // maximum edge length, in px
    var TAU = Math.PI * 2;

    var W = 0;
    var H = 0;
    var dpr = 1;
    var nodes = [];
    var edges = [];
    var pulses = [];
    var colors = {};
    var raf = 0;
    var last = 0;
    var running = false;

    // Deterministic PRNG (mulberry32) so the layout is stable between rebuilds.
    function rng(seed) {
      return function () {
        seed = (seed + 0x6d2b79f5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function readColors() {
      var cs = getComputedStyle(root);
      function v(name) {
        return cs.getPropertyValue(name).trim();
      }
      colors.edge = v('--net-edge');
      colors.node = v('--net-node');
      colors.halo = v('--net-halo');
      colors.pulse = v('--net-pulse');
    }

    function addEdge(a, b) {
      if (nodes[a].links.indexOf(b) !== -1) return;
      nodes[a].links.push(b);
      nodes[b].links.push(a);
      edges.push({ a: a, b: b });
    }

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      layer.width = canvas.width;
      layer.height = canvas.height;

      var rand = rng(7);
      nodes = [];
      edges = [];
      pulses = [];

      // Jittered grid with gaps: organic, but never crowded.
      var cols = Math.ceil(W / SPACING) + 2;
      var rows = Math.ceil(H / SPACING) + 2;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          if (rand() < 0.18) continue;
          nodes.push({
            x: (c - 0.5) * SPACING + (rand() - 0.5) * SPACING * 0.75,
            y: (r - 0.5) * SPACING + (rand() - 0.5) * SPACING * 0.75,
            s: rand(),
            links: []
          });
        }
      }

      // Link each node to 2–4 of its nearest neighbours.
      var order = nodes.map(function (_, i) { return i; }).sort(function () { return rand() - 0.5; });
      order.forEach(function (i) {
        var want = 2 + Math.floor(nodes[i].s * 3);
        var near = nodes
          .map(function (n, j) {
            return { j: j, d: Math.hypot(n.x - nodes[i].x, n.y - nodes[i].y) };
          })
          .filter(function (o) { return o.j !== i && o.d <= LINK_DIST; })
          .sort(function (a, b) { return a.d - b.d; });
        for (var k = 0; k < near.length && nodes[i].links.length < want; k++) {
          if (nodes[near[k].j].links.length >= 4) continue;
          addEdge(i, near[k].j);
        }
      });

      // Nobody gets left alone.
      nodes.forEach(function (n, i) {
        if (n.links.length) return;
        var best = -1;
        var bestD = Infinity;
        nodes.forEach(function (m, j) {
          if (j === i) return;
          var d = Math.hypot(m.x - n.x, m.y - n.y);
          if (d < bestD) {
            bestD = d;
            best = j;
          }
        });
        if (best >= 0) addEdge(i, best);
      });

      var count = W < 600 ? 7 : Math.min(22, Math.max(8, Math.round(edges.length / 40)));
      for (var p = 0; p < count; p++) pulses.push(spawn({}));
    }

    function paintLayer() {
      readColors();
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lctx.clearRect(0, 0, W, H);

      lctx.strokeStyle = colors.edge;
      lctx.lineWidth = 1;
      lctx.beginPath();
      edges.forEach(function (e) {
        lctx.moveTo(nodes[e.a].x, nodes[e.a].y);
        lctx.lineTo(nodes[e.b].x, nodes[e.b].y);
      });
      lctx.stroke();

      nodes.forEach(function (n) {
        if (n.s > 0.92) {
          var halo = lctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, 22);
          halo.addColorStop(0, colors.halo);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = halo;
          lctx.beginPath();
          lctx.arc(n.x, n.y, 22, 0, TAU);
          lctx.fill();
        }
      });

      lctx.fillStyle = colors.node;
      nodes.forEach(function (n) {
        lctx.beginPath();
        lctx.arc(n.x, n.y, n.s > 0.92 ? 3.2 : 1.3 + n.s * 1.2, 0, TAU);
        lctx.fill();
      });
    }

    // A pulse rides one edge from a to b, then hops to a random connected edge.
    function spawn(p) {
      var e = edges[Math.floor(Math.random() * edges.length)];
      var forward = Math.random() < 0.5;
      p.a = forward ? e.a : e.b;
      p.b = forward ? e.b : e.a;
      p.t = Math.random() * 0.5;
      p.v = 0.006 + Math.random() * 0.006;
      p.hops = 0;
      p.max = 5 + Math.floor(Math.random() * 8);
      p.alpha = 0;
      return p;
    }

    function step(p, dt) {
      p.t += p.v * dt;
      p.alpha = Math.min(1, p.alpha + 0.03 * dt);
      if (p.t < 1) return;

      p.hops++;
      var links = nodes[p.b].links;
      var next = links.length ? links[Math.floor(Math.random() * links.length)] : -1;
      if (p.hops >= p.max || next < 0) {
        spawn(p); // fades in again somewhere else
      } else {
        p.a = p.b;
        p.b = next;
        p.t = 0;
      }
    }

    function drawPulse(p) {
      var A = nodes[p.a];
      var B = nodes[p.b];
      var x = A.x + (B.x - A.x) * p.t;
      var y = A.y + (B.y - A.y) * p.t;
      var t0 = Math.max(0, p.t - 0.28);
      var tx = A.x + (B.x - A.x) * t0;
      var ty = A.y + (B.y - A.y) * t0;
      var rgb = colors.pulse;

      var trail = ctx.createLinearGradient(tx, ty, x, y);
      trail.addColorStop(0, 'rgba(' + rgb + ', 0)');
      trail.addColorStop(1, 'rgba(' + rgb + ', ' + 0.55 * p.alpha + ')');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, TAU);
      ctx.fillStyle = 'rgba(' + rgb + ', ' + 0.16 * p.alpha + ')';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fillStyle = 'rgba(' + rgb + ', ' + 0.9 * p.alpha + ')';
      ctx.fill();
    }

    function showLayer() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(layer, 0, 0);
    }

    function frame(ts) {
      raf = requestAnimationFrame(frame);
      if (ts - last < 33) return; // ~30 fps is plenty for slow pulses
      var dt = Math.min(3, (ts - last) / 16.67) || 1;
      last = ts;

      showLayer();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pulses.forEach(function (p) {
        step(p, dt);
        drawPulse(p);
      });
    }

    function render() {
      paintLayer();
      showLayer();
    }

    function start() {
      if (running || reduceMotion.matches || !edges.length) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        build();
        render();
      }, 180);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });

    document.addEventListener('themechange', render);

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', function () {
        stop();
        render();
        start();
      });
    }

    build();
    render();
    start();
  }

  /* ------------------------------------------------------------------
   * Theme: follows the system until the visitor picks a side.
   * ------------------------------------------------------------------ */
  var STORAGE_KEY = 'jw-theme';
  var THEME_COLORS = { light: '#fbf7ee', dark: '#0e161b' };

  function readStore() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null; // storage blocked: just follow the system
    }
  }

  function applyTheme(theme, persist) {
    root.setAttribute('data-theme', theme);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);

    var toggles = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].setAttribute('aria-pressed', String(theme === 'dark'));
      toggles[i].setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (e) {
        /* private mode: the choice just won't stick */
      }
    }

    document.dispatchEvent(new CustomEvent('themechange'));
  }

  function initTheme() {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);

    var toggles = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].addEventListener('click', function () {
        var dark = root.getAttribute('data-theme') === 'dark';
        applyTheme(dark ? 'light' : 'dark', true);
      });
    }

    if (window.matchMedia) {
      var system = window.matchMedia('(prefers-color-scheme: dark)');
      var follow = function (e) {
        if (!readStore()) applyTheme(e.matches ? 'dark' : 'light', false);
      };
      if (system.addEventListener) system.addEventListener('change', follow);
      else if (system.addListener) system.addListener(follow);
    }
  }

  /* ------------------------------------------------------------------
   * Scroll spy: highlights the current section in the sidebar contents
   * and the mobile top bar, and slides the top bar in after the hero.
   * ------------------------------------------------------------------ */
  function initScrollSpy() {
    var navs = document.querySelectorAll('.toc a[href^="#"], .topbar__nav a[href^="#"]');
    if (!navs.length) return;

    var byId = {};
    var links = [];
    for (var i = 0; i < navs.length; i++) {
      var id = navs[i].getAttribute('href').slice(1);
      if (!document.getElementById(id)) continue;
      links.push(navs[i]);
      (byId[id] = byId[id] || []).push(navs[i]);
    }
    if (!links.length) return;

    var ids = Object.keys(byId);
    var sections = ids.map(function (id) { return document.getElementById(id); });
    var topbar = document.getElementById('topbar');
    var topnav = document.getElementById('topbar-nav');
    var hero = document.getElementById('hero');
    var current = null;
    var ticking = false;

    function mark(id) {
      var own = byId[id];
      for (var i = 0; i < links.length; i++) {
        if (own.indexOf(links[i]) !== -1) links[i].setAttribute('aria-current', 'true');
        else links[i].removeAttribute('aria-current');
      }
    }

    // Keep the active chip visible inside the horizontally scrolling bar.
    function revealChip() {
      if (!topnav || !topbar.classList.contains('is-shown')) return;
      var chip = topnav.querySelector('[aria-current="true"]');
      if (!chip) return;
      var left = chip.offsetLeft - topnav.offsetLeft;
      var right = left + chip.offsetWidth;
      if (left >= topnav.scrollLeft && right <= topnav.scrollLeft + topnav.clientWidth) return;
      topnav.scrollLeft = left - (topnav.clientWidth - chip.offsetWidth) / 2;
    }

    function update() {
      ticking = false;

      var line = window.innerHeight * 0.35;
      var active = ids[0];
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= line) active = ids[i];
      }
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) active = ids[ids.length - 1];

      if (topbar) {
        var past = hero ? hero.getBoundingClientRect().bottom < -8 : window.scrollY > 240;
        topbar.classList.toggle('is-shown', past);
      }

      if (active !== current) {
        current = active;
        mark(active);
        revealChip();
      }
    }

    function schedule() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
  }

  initTheme();
  initScrollSpy();
  initNetwork();
})();
