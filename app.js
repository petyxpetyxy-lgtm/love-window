(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  /* ============================================================
     ФОН: искорки
     ============================================================ */
  (function sparkles() {
    var box = $('#sparkles');
    if (!box) return;
    for (var i = 0; i < 26; i++) {
      var s = document.createElement('i');
      s.className = 'sp';
      s.style.left = (Math.random() * 100).toFixed(2) + '%';
      s.style.top = (Math.random() * 100).toFixed(2) + '%';
      var sz = (Math.random() * 2 + 1).toFixed(1);
      s.style.width = sz + 'px';
      s.style.height = sz + 'px';
      s.style.animationDelay = (Math.random() * 6).toFixed(2) + 's';
      s.style.animationDuration = (3 + Math.random() * 4).toFixed(2) + 's';
      box.appendChild(s);
    }
  })();

  /* ============================================================
     КАРУСЕЛЬ
     ============================================================ */
  var slides = $$('.slide');
  var dotsWrap = $('#dots');
  var curEl = $('#cur');
  var windowEl = $('#window');
  var hint = $('#hint');
  var N = slides.length;
  var active = 0;
  var dots = [];

  function hideHint() {
    if (hint && !hint.classList.contains('off')) hint.classList.add('off');
  }

  slides.forEach(function (slide, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dot';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', 'Фото ' + (i + 1));
    b.addEventListener('click', function () { setActive(i); });
    dotsWrap.appendChild(b);
    dots.push(b);
  });

  function layout() {
    slides.forEach(function (slide, i) {
      var diff = ((i - active) % N + N) % N;
      if (diff > N / 2) diff -= N;
      var far = Math.abs(diff) > 1;
      slide.classList.toggle('is-active', diff === 0);
      slide.classList.toggle('is-right', diff === 1);
      slide.classList.toggle('is-left', diff === -1);
      slide.classList.toggle('is-far', far);
      slide.setAttribute('aria-hidden', diff === 0 ? 'false' : 'true');
    });
    dots.forEach(function (d, i) {
      d.classList.toggle('on', i === active);
      d.setAttribute('aria-selected', i === active ? 'true' : 'false');
    });
    curEl.textContent = ('0' + (active + 1)).slice(-2);
  }

  function setActive(i) {
    i = ((i % N) + N) % N;
    if (i === active) return;
    active = i;
    layout();
    hideHint();
  }

  function nextSlide() { setActive(active + 1); }
  function prevSlide() { setActive(active - 1); }

  layout();

  $('#next').addEventListener('click', function (e) { e.stopPropagation(); nextSlide(); });
  $('#prev').addEventListener('click', function (e) { e.stopPropagation(); prevSlide(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') nextSlide();
    else if (e.key === 'ArrowLeft') prevSlide();
  });

  /* лёгкий наклон окна за мышкой */
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && windowEl) {
    windowEl.addEventListener('pointermove', function (e) {
      var r = windowEl.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      windowEl.style.setProperty('--ry', (dx * 3).toFixed(2) + 'deg');
      windowEl.style.setProperty('--rx', (-dy * 2.2).toFixed(2) + 'deg');
    });
    windowEl.addEventListener('pointerleave', function () {
      windowEl.style.setProperty('--ry', '0deg');
      windowEl.style.setProperty('--rx', '0deg');
    });
  }

  /* ============================================================
     ФИЗИКА СЕРДЕЧЕК
     ============================================================ */
  var stage = $('#stage');
  var fx = $('#fx');
  var W = 320, H = 240;
  var bodies = [];
  var timers = [];
  var raf = 0;
  var lastT = 0;
  var G = 1500;

  var HEART_PATH = 'M12 21.2c-.3 0-.6-.1-.8-.3C8.1 18.6 1.4 13.4 1.4 8.2 1.4 5 3.9 2.4 7.1 2.4c1.7 0 3.3.8 4.4 2.1 1.1-1.3 2.7-2.1 4.4-2.1 3.2 0 5.7 2.6 5.7 5.8 0 5.2-6.7 10.4-9.8 12.7-.2.2-.5.3-.8.3z';
  var GRADS = ['url(#gA)', 'url(#gB)', 'url(#gC)', 'url(#gD)'];

  function measure() {
    var r = stage.getBoundingClientRect();
    if (r.width > 0) { W = r.width; H = r.height; }
  }
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measure);
  if (window.ResizeObserver) {
    try { new ResizeObserver(measure).observe(stage); } catch (err) {}
  }

  function renderBody(b) {
    b.el.style.transform =
      'translate3d(' + (b.x - b.w / 2).toFixed(2) + 'px,' +
      (b.y - b.h / 2).toFixed(2) + 'px,0) rotate(' + b.a.toFixed(4) + 'rad)';
  }

  function addBody(vis, o) {
    var outer = document.createElement('div');
    outer.className = 'fx-body';
    outer.appendChild(vis);
    fx.appendChild(outer);

    var b = {
      el: outer,
      vis: vis,
      kind: o.kind || 'heart',
      x: o.x,
      y: o.y,
      vx: o.vx || 0,
      vy: o.vy || 0,
      a: o.a || 0,
      va: o.va || 0,
      w: o.w,
      h: o.h,
      ex: o.ex == null ? o.w / 2 : o.ex,
      ey: o.ey == null ? o.h / 2 : o.ey,
      cr: o.cr == null ? Math.min(o.w, o.h) * 0.42 : o.cr,
      mass: o.mass == null ? 1 : o.mass,
      rest: o.rest == null ? 0.42 : o.rest,
      grav: o.grav == null ? G : o.grav,
      dragging: false
    };

    bodies.push(b);
    renderBody(b);
    kick();
    return b;
  }

  function heartVis(size, grad) {
    var el = document.createElement('div');
    el.className = 'fx-vis heart';
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + HEART_PATH + '" fill="' + grad + '"/></svg>';
    return el;
  }

  function spawnHeart() {
    if (bodies.length > 128) return;
    var minS = clamp(W * 0.030, 14, 22);
    var maxS = clamp(W * 0.078, 30, 54);
    var size = rand(minS, maxS);
    var el = heartVis(size, GRADS[(Math.random() * GRADS.length) | 0]);
    addBody(el, {
      kind: 'heart',
      x: rand(size, Math.max(size + 1, W - size)),
      y: -size * 0.6,
      vx: rand(-95, 95),
      vy: rand(110, 330),
      a: rand(-0.6, 0.6),
      va: rand(-2.4, 2.4),
      w: size,
      h: size,
      ex: size * 0.4,
      ey: size * 0.4,
      cr: size * 0.44,
      mass: Math.max(0.7, Math.pow(size / 26, 2)),
      rest: 0.46
    });
  }

  function rain() {
    if (bodies.length > 112) return;
    var n = clamp(Math.round(W / 13), 26, 56);
    for (var i = 0; i < n; i++) {
      (function (k) {
        timers.push(setTimeout(spawnHeart, 60 + k * 24));
      })(i);
    }
    hideHint();
  }

  function bigHeart() {
    var bigCount = bodies.filter(function (b) { return b.kind === 'big'; }).length;
    if (bigCount >= 3) return;

    var size = Math.max(150, Math.min(W * 0.52, H * 0.74, 270));
    var el = document.createElement('div');
    el.className = 'fx-vis heart big';
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.style.setProperty('--s', size + 'px');
    el.innerHTML =
      '<div class="bh-inner">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + HEART_PATH + '" fill="url(#gBig)"/></svg>' +
        '<span class="bh-label">моё сердце<br>для тебя</span>' +
      '</div>';

    addBody(el, {
      kind: 'big',
      x: W / 2 + rand(-W * 0.05, W * 0.05),
      y: -size * 0.8,
      vx: rand(-20, 20),
      vy: rand(40, 90),
      a: rand(-0.04, 0.04),
      va: rand(-0.12, 0.12),
      w: size,
      h: size,
      ex: size * 0.39,
      ey: size * 0.4,
      cr: size * 0.41,
      mass: 26,
      rest: 0.3,
      grav: 1250
    });
    hideHint();
  }

  function spawnTablet() {
    if (bodies.length > 132) return;
    var w = clamp(W * 0.285, 92, 184);
    var h = w * 0.36;
    var el = document.createElement('div');
    el.className = 'fx-vis plaque p' + (1 + ((Math.random() * 4) | 0));
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.fontSize = (w * 0.093).toFixed(1) + 'px';
    el.textContent = 'я люблю тебя';

    addBody(el, {
      kind: 'tablet',
      x: rand(w / 2 + 6, Math.max(w / 2 + 7, W - w / 2 - 6)),
      y: -h,
      vx: rand(-35, 35),
      vy: rand(60, 220),
      a: rand(-0.26, 0.26),
      va: rand(-1.7, 1.7),
      w: w,
      h: h,
      ex: w / 2,
      ey: h * 0.59,
      cr: h * 0.5,
      mass: Math.max(1.2, Math.pow(h / 20, 2)),
      rest: 0.24
    });
  }

  function tablets() {
    var n = clamp(Math.round(W / 54), 9, 13);
    for (var i = 0; i < n; i++) {
      (function (k) {
        timers.push(setTimeout(spawnTablet, 200 + k * 82));
      })(i);
    }
    hideHint();
  }

  function removeBodyAt(i) {
    var b = bodies[i];
    if (!b) return;
    bodies.splice(i, 1);
    if (b.el.parentNode) b.el.parentNode.removeChild(b.el);
  }

  function clearAll() {
    timers.forEach(function (t) { clearTimeout(t); });
    timers.length = 0;

    bodies.forEach(function (b) {
      b.vis.classList.add('poof');
      b.vis.classList.remove('grabbed');
    });
    var doomed = bodies.slice();
    bodies.length = 0;
    drag = null;
    swipe = null;
    stage.classList.remove('dragging-heart', 'over-heart');

    setTimeout(function () {
      doomed.forEach(function (b) {
        if (b.el.parentNode) b.el.parentNode.removeChild(b.el);
      });
    }, 380);
  }

  function kick() {
    if (!raf) {
      lastT = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function collide() {
    var e = 0.3;
    for (var i = 0; i < bodies.length; i++) {
      var a = bodies[i];
      for (var j = i + 1; j < bodies.length; j++) {
        var b = bodies[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var min = a.cr + b.cr;
        var d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;

        var d = Math.sqrt(d2);
        var nx = dx / d;
        var ny = dy / d;
        var overlap = min - d;

        if (a.dragging) {
          b.x += nx * overlap;
          b.y += ny * overlap;
          var vnA = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vnA < 0) {
            b.vx -= (1 + e) * vnA * nx;
            b.vy -= (1 + e) * vnA * ny;
          }
          continue;
        }
        if (b.dragging) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          var vnB = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vnB > 0) {
            a.vx -= (1 + e) * vnB * nx;
            a.vy -= (1 + e) * vnB * ny;
          }
          continue;
        }

        var ma = a.mass;
        var mb = b.mass;
        var total = ma + mb;

        a.x -= nx * overlap * (mb / total);
        a.y -= ny * overlap * (mb / total);
        b.x += nx * overlap * (ma / total);
        b.y += ny * overlap * (ma / total);

        var rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rvn < 0) {
          var imp = -(1 + e) * rvn / (1 / ma + 1 / mb);
          a.vx -= imp * nx / ma;
          a.vy -= imp * ny / ma;
          b.vx += imp * nx / mb;
          b.vy += imp * ny / mb;
        }
      }
    }
  }

  function step(dt) {
    var i;

    for (i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.dragging) continue;

      b.vy += b.grav * dt;
      b.vx *= Math.pow(0.996, dt * 60);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
    }

    collide();

    for (i = 0; i < bodies.length; i++) {
      var c = bodies[i];
      if (c.dragging) { renderBody(c); continue; }

      if (c.x < c.ex) {
        c.x = c.ex;
        if (c.vx < 0) c.vx = -c.vx * 0.55;
      } else if (c.x > W - c.ex) {
        c.x = W - c.ex;
        if (c.vx > 0) c.vx = -c.vx * 0.55;
      }

      if (c.y > H - c.ey) {
        c.y = H - c.ey;
        if (c.vy > 0) c.vy = -c.vy * c.rest;
        if (Math.abs(c.vy) < 62) c.vy = 0;
        c.vx *= Math.pow(0.82, dt * 60);
        c.va *= Math.pow(0.86, dt * 60);
        if (Math.abs(c.vx) < 4) c.vx = 0;
        if (Math.abs(c.va) < 0.06) c.va = 0;
      }

      /* страховка: если что-то улетело за пределы — убрать */
      if (c.y - c.ey > H + 60) {
        removeBodyAt(i);
        i--;
        continue;
      }

      renderBody(c);
    }
  }

  function tick(now) {
    raf = 0;
    var dt = lastT ? Math.min((now - lastT) / 1000, 0.034) : 0.016;
    lastT = now;
    step(dt);
    if (bodies.length) raf = requestAnimationFrame(tick);
    else lastT = 0;
  }

  /* отладка: прокрутить физику без ожидания (для скриншотов) */
  function simulate(sec) {
    var steps = Math.min(1200, Math.round(sec * 60));
    for (var s = 0; s < steps; s++) step(1 / 60);
    bodies.forEach(renderBody);
  }

  /* ============================================================
     ПЕРЕТАСКИВАНИЕ / БРОСКИ
     ============================================================ */
  var drag = null;
  var swipe = null;

  function localPoint(e) {
    var r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function bodyAt(p) {
    for (var i = bodies.length - 1; i >= 0; i--) {
      var b = bodies[i];
      if (Math.abs(p.x - b.x) <= b.ex * 1.1 && Math.abs(p.y - b.y) <= b.ey * 1.1) return b;
    }
    return null;
  }

  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;

    var p = localPoint(e);
    var hit = bodyAt(p);

    if (hit) {
      e.preventDefault();
      hit.dragging = true;
      hit.vis.classList.add('grabbed');
      stage.classList.add('dragging-heart');

      /* поднять наверх */
      var idx = bodies.indexOf(hit);
      if (idx >= 0) {
        bodies.splice(idx, 1);
        bodies.push(hit);
        fx.appendChild(hit.el);
      }

      drag = {
        b: hit,
        id: e.pointerId,
        x: p.x,
        y: p.y,
        lx: p.x,
        ly: p.y,
        t: performance.now(),
        vx: 0,
        vy: 0,
        moved: 0
      };

      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    } else {
      swipe = { id: e.pointerId, x: p.x, y: p.y, dx: 0, dy: 0, t: performance.now() };
    }
  });

  stage.addEventListener('pointermove', function (e) {
    if (drag && e.pointerId === drag.id) {
      var p = localPoint(e);
      var now = performance.now();
      var dt = Math.max((now - drag.t) / 1000, 0.008);

      drag.vx = (p.x - drag.lx) / dt;
      drag.vy = (p.y - drag.ly) / dt;
      drag.lx = p.x;
      drag.ly = p.y;
      drag.t = now;
      drag.moved = Math.max(drag.moved, Math.sqrt(Math.pow(p.x - drag.x, 2) + Math.pow(p.y - drag.y, 2)));

      var b = drag.b;
      b.x = clamp(p.x, b.ex, W - b.ex);
      b.y = clamp(p.y, b.ey, H - b.ey);
      renderBody(b);
      e.preventDefault();
      return;
    }

    if (swipe && e.pointerId === swipe.id) {
      var q = localPoint(e);
      swipe.dx = q.x - swipe.x;
      swipe.dy = q.y - swipe.y;
      return;
    }

    if (e.pointerType === 'mouse') {
      stage.classList.toggle('over-heart', !!bodyAt(localPoint(e)));
    }
  });

  function endPointer(e, cancelled) {
    if (drag && e.pointerId === drag.id) {
      var b = drag.b;
      b.dragging = false;
      b.vis.classList.remove('grabbed');
      stage.classList.remove('dragging-heart');

      if (!cancelled && drag.moved < 7) {
        /* лёгкий тап по сердечку — подпрыгивает */
        b.vy = -760 - Math.random() * 230;
        b.vx = rand(-210, 210);
        b.va = rand(-7, 7);
      } else if (!cancelled) {
        b.vx = clamp(drag.vx * 0.85, -2200, 2200);
        b.vy = clamp(drag.vy * 0.85, -2200, 2200);
        b.va = clamp(drag.vx * 0.045, -9, 9);
      } else {
        b.vy = 0;
      }

      drag = null;
      kick();
      hideHint();
    }

    if (swipe && e.pointerId === swipe.id) {
      var movedX = swipe.dx || 0;
      var movedY = swipe.dy || 0;
      if (!cancelled && Math.abs(movedX) > 46 && Math.abs(movedX) > Math.abs(movedY) * 1.25) {
        if (movedX < 0) nextSlide();
        else prevSlide();
      }
      swipe = null;
      hideHint();
    }
  }

  stage.addEventListener('pointerup', function (e) { endPointer(e, false); });
  stage.addEventListener('pointercancel', function (e) { endPointer(e, true); });
  stage.addEventListener('pointerleave', function (e) {
    if (!drag && !swipe) stage.classList.remove('over-heart');
    if (e.pointerType === 'mouse' && drag) {
      /* мышь вышла за окно с зажатой кнопкой — корректно отпускаем */
      endPointer(e, false);
    }
  });

  /* ============================================================
     КНОПКИ
     ============================================================ */
  $('#h1').addEventListener('click', rain);
  $('#h2').addEventListener('click', bigHeart);
  $('#h3').addEventListener('click', tablets);
  $('#clear').addEventListener('click', clearAll);

  /* ============================================================
     МУЗЫКА И БИТ
     ============================================================ */
  var song = $('#song');
  var soundBtn = $('#sound');

  /*
    Трек slowed, темп ровный: удар примерно каждые 0.6233 с.
    Первый бит — на 10-й секунде (после вступления), последний — на 109-й.
  */
  var BEAT_START = 10.0;
  var BEAT_STEP = 0.6233;
  var BEAT_END = 109.1;
  var beats = [];
  for (var bt = BEAT_START; bt <= BEAT_END; bt += BEAT_STEP) beats.push(bt);

  var musicWanted = true;
  var beatRaf = 0;
  var beatIdx = 0;
  var lastAudioT = 0;
  var beatClassTimer = 0;

  function updateSoundUI() {
    var playing = !!song && !song.paused && !song.ended;
    soundBtn.classList.toggle('on', playing);
    soundBtn.classList.toggle('off', !playing && !musicWanted);
    soundBtn.classList.toggle('waiting', !playing && musicWanted);
    soundBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    var label = playing ? 'Выключить музыку' : 'Включить музыку';
    soundBtn.setAttribute('aria-label', label);
    soundBtn.title = label;
  }

  function playMusic() {
    if (!song) return;
    musicWanted = true;
    var p = song.play();
    if (p && p.catch) {
      p.catch(function () {
        /* автозапуск заблокирован — ждём первого касания */
        updateSoundUI();
      });
    }
    updateSoundUI();
  }

  function stopBeatLoop() {
    if (beatRaf) cancelAnimationFrame(beatRaf);
    beatRaf = 0;
    stage.classList.remove('beat');
    clearTimeout(beatClassTimer);
  }

  function startBeatLoop() {
    if (beatRaf || !song) return;
    beatIdx = 0;
    while (beatIdx < beats.length && beats[beatIdx] < song.currentTime - 0.03) beatIdx++;
    lastAudioT = song.currentTime;
    beatRaf = requestAnimationFrame(beatTick);
  }

  function beatTick() {
    beatRaf = 0;
    if (!song || song.paused) return;

    var t = song.currentTime;
    if (t < lastAudioT - 0.5) beatIdx = 0; /* трек зациклился */

    while (beatIdx < beats.length && beats[beatIdx] <= t + 0.035) {
      if (beats[beatIdx] >= t - 0.075) onBeat();
      beatIdx++;
    }

    lastAudioT = t;
    beatRaf = requestAnimationFrame(beatTick);
  }

  function onBeat() {
    /* фото мягко увеличивается на удар */
    stage.classList.remove('beat');
    void stage.offsetWidth;
    stage.classList.add('beat');
    clearTimeout(beatClassTimer);
    beatClassTimer = setTimeout(function () {
      stage.classList.remove('beat');
    }, 580);

    /* сердечки подпрыгивают в такт */
    var hopped = false;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.dragging) continue;

      var f = b.kind === 'heart' ? 1 : (b.kind === 'big' ? 0.62 : 0.55);
      var impulse = rand(205, 305) * f;

      if (b.vy > -impulse) b.vy = -impulse;
      b.vx += rand(-26, 26) * f;
      b.va += rand(-1.1, 1.1) * f;
      hopped = true;
    }
    if (hopped) kick();
  }

  if (song) {
    song.volume = 0.55;
    song.addEventListener('play', function () {
      updateSoundUI();
      startBeatLoop();
    });
    song.addEventListener('pause', function () {
      updateSoundUI();
      stopBeatLoop();
    });
    song.addEventListener('ended', function () {
      updateSoundUI();
      stopBeatLoop();
    });

    /* включаем при первом касании, если браузер не разрешил автозапуск */
    function unlockMusic(e) {
      if (e && e.target && e.target.closest && e.target.closest('#sound')) return;
      if (musicWanted && song.paused) playMusic();
    }
    document.addEventListener('pointerdown', unlockMusic, true);
    document.addEventListener('keydown', function (e) {
      if (musicWanted && song.paused) playMusic();
    }, true);

    soundBtn.addEventListener('click', function () {
      if (song.paused) playMusic();
      else {
        musicWanted = false;
        song.pause();
      }
    });

    updateSoundUI();
    setTimeout(function () {
      if (musicWanted) playMusic();
    }, 120);
  }

  /* ============================================================
     ОТЛАДКА ДЛЯ СКРИНШОТОВ
     ============================================================ */
  var q = new URLSearchParams(location.search);
  if (q.get('still') !== null) document.body.classList.add('no-anim');
  var slideQ = parseInt(q.get('slide'), 10);
  if (slideQ >= 1) setTimeout(function () { setActive(slideQ - 1); }, 320);
  if (q.get('rain') !== null) setTimeout(rain, 260);
  if (q.get('big') !== null) setTimeout(bigHeart, 300);
  if (q.get('love') !== null) setTimeout(tablets, 300);
  if (q.get('demo') !== null) {
    setTimeout(rain, 260);
    setTimeout(bigHeart, 1500);
    setTimeout(tablets, 2800);
  }
  if (q.get('sim') !== null) {
    setTimeout(function () { simulate(parseFloat(q.get('sim')) || 6); }, 5200);
  }
  if (q.get('beat') !== null) {
    setTimeout(function () {
      onBeat();
      setInterval(onBeat, 640);
    }, 900);
  }
  if (q.get('dbg') !== null) {
    setTimeout(function () {
      var d = document.createElement('div');
      d.id = 'dbg';
      d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;background:#000;color:#0f0;font:11px monospace;padding:4px 6px;max-width:900px;line-height:1.35;display:block;';
      d.textContent = 'W=' + Math.round(W) + ' H=' + Math.round(H) +
        ' inner=' + window.innerWidth + 'x' + window.innerHeight +
        ' stageRect=' + Math.round(stage.getBoundingClientRect().width) + 'x' + Math.round(stage.getBoundingClientRect().height) +
        ' winRect=' + Math.round(windowEl.getBoundingClientRect().width) +
        ' cssW=' + getComputedStyle(windowEl).width +
        ' song=' + (song ? (song.paused ? 'paused' : 'playing') + '/' + song.currentTime.toFixed(1) : 'none') +
        ' || ' +
        bodies.map(function (b) {
          return b.kind + ':' + Math.round(b.x) + ',' + Math.round(b.y) + ',w' + Math.round(b.w) + ',a' + b.a.toFixed(2);
        }).join(' | ');
      document.body.appendChild(d);
    }, 6200);
  }
})();
