(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  /* ================= 音乐（Web Audio 合成《生日快乐》） ================= */
  var Sound = (function () {
    var ac = null, master = null, muted = false, started = false, loopTimer = null;
    var N = { G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
    var MELODY = [
      ['G4', .5], ['G4', .5], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
      ['G4', .5], ['G4', .5], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
      ['G4', .5], ['G4', .5], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2],
      ['F5', .5], ['F5', .5], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2]
    ];

    function ensure() {
      if (ac) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ac.destination);
    }

    function note(freq, at, dur, vol, type) {
      if (!ac) return;
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g);
      g.connect(master);
      o.start(at);
      o.stop(at + dur + 0.03);
    }

    function schedule() {
      if (!ac || !started) return;
      var beat = 0.5;
      var t = ac.currentTime + 0.15;
      var total = 0;
      MELODY.forEach(function (item) {
        var name = item[0], b = item[1];
        var d = b * beat;
        note(N[name], t, d * 0.92, 0.2);
        note(N[name] * 2, t, d * 0.55, 0.025, 'sine');
        t += d;
        total += d;
      });
      loopTimer = setTimeout(schedule, (total + 1.4) * 1000);
    }

    function start() {
      ensure();
      if (!ac) return;
      var doStart = function () {
        if (started) return;
        started = true;
        schedule();
      };
      if (ac.state === 'suspended') {
        ac.resume().then(function () {
          if (ac.state === 'running') doStart();
        }).catch(function () {});
      } else {
        doStart();
      }
    }

    function toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    }

    function running() { return !!(ac && started && ac.state === 'running'); }

    function noise(dur, type, freq, vol) {
      if (!ac) return;
      var len = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        var k = 1 - i / len;
        data[i] = (Math.random() * 2 - 1) * k * k;
      }
      var src = ac.createBufferSource();
      src.buffer = buf;
      var f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      var g = ac.createGain();
      g.gain.value = vol;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    }

    function pop() {
      ensure();
      if (!ac) return;
      var t = ac.currentTime;
      noise(0.42, 'highpass', 800, 0.55);
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(170, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.36);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.45);
    }

    function blow() {
      ensure();
      if (!ac) return;
      noise(0.85, 'lowpass', 1100, 0.32);
    }

    return { start: start, toggleMute: toggleMute, pop: pop, blow: blow, running: running };
  })();

  /* ================= 烟花粒子 ================= */
  var canvas = $('#fx');
  var fx = canvas.getContext('2d');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = window.innerWidth;
  var H = window.innerHeight;

  function sizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  var particles = [];

  function explode(x, y, hue, count, power) {
    count = count || 80;
    power = power || 7;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = power * (0.25 + Math.random() * 0.95);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rand(0, 1.2),
        life: 1,
        decay: rand(0.008, 0.02),
        hue: hue + rand(-18, 18),
        size: rand(1.4, 3.3),
        grav: rand(0.032, 0.075)
      });
    }
    if (particles.length > 2800) particles.splice(0, particles.length - 2800);
  }

  function fxLoop() {
    fx.globalCompositeOperation = 'destination-out';
    fx.fillStyle = 'rgba(0,0,0,0.18)';
    fx.fillRect(0, 0, W, H);
    fx.globalCompositeOperation = 'lighter';
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + p.grav;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0 || p.y > H + 40) {
        particles.splice(i, 1);
        continue;
      }
      fx.beginPath();
      fx.fillStyle = 'hsla(' + p.hue + ',100%,' + (55 + p.life * 25) + '%,' + p.life + ')';
      fx.arc(p.x, p.y, p.size * p.life + 0.4, 0, Math.PI * 2);
      fx.fill();
    }
    fx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(fxLoop);
  }
  requestAnimationFrame(fxLoop);

  var fwTimer = null;
  function stopFireworks() {
    if (fwTimer) {
      clearTimeout(fwTimer);
      fwTimer = null;
    }
  }
  function startFireworks(ms, gap) {
    stopFireworks();
    var end = performance.now() + ms;
    var shoot = function () {
      explode(rand(W * 0.12, W * 0.88), rand(H * 0.1, H * 0.52), rand(0, 360), 60 + Math.random() * 50, rand(4.5, 8.5));
      if (performance.now() < end) {
        fwTimer = setTimeout(shoot, (gap || 280) + Math.random() * 260);
      }
    };
    shoot();
  }

  /* ================= 场景控制 ================= */
  var scenes = {};
  $$('.scene').forEach(function (el) { scenes[el.id] = el; });

  function showScene(id) {
    Object.keys(scenes).forEach(function (key) {
      scenes[key].classList.toggle('active', key === id);
    });
  }

  var timers = [];
  function later(fn, ms) {
    var t = setTimeout(fn, ms);
    timers.push(t);
    return t;
  }
  function clearTimers() {
    timers.forEach(function (t) { clearTimeout(t); });
    timers = [];
  }

  /* ================= 音乐提示 & 静音 ================= */
  var hint = $('#audioHint');
  function hideHint() { hint.classList.add('hide'); }

  var muteBtn = $('#muteBtn');
  muteBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    Sound.start();
    hideHint();
    var m = Sound.toggleMute();
    muteBtn.classList.toggle('muted', m);
    muteBtn.setAttribute('aria-label', m ? '开启声音' : '关闭声音');
    muteBtn.title = m ? '开启声音' : '关闭声音';
  });

  document.addEventListener('pointerdown', function () {
    Sound.start();
    hideHint();
  }, { once: true });

  Sound.start();
  setTimeout(function () {
    if (Sound.running()) hideHint();
  }, 700);

  /* ================= 首页三个蛋糕 ================= */
  var home = $('#scene-home');

  $$('.cake-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      Sound.start();
      hideHint();
      var target = btn.getAttribute('data-target');
      btn.classList.add('vanishing');
      home.classList.add('choosing');

      if (target === 'wish') {
        var r = btn.getBoundingClientRect();
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        explode(cx, cy, 45, 110, 8.5);
        explode(cx, cy, 330, 80, 7);
        later(function () {
          home.classList.remove('choosing');
          showScene('scene-wish');
          revealWish();
          startFireworks(5200, 260);
        }, 640);
      } else if (target === 'cake') {
        later(function () {
          home.classList.remove('choosing');
          enterCakeScene();
        }, 430);
      } else {
        later(function () {
          home.classList.remove('choosing');
          playGift();
        }, 430);
      }
    });
  });

  /* ================= 祝福语 ================= */
  var WISH_LINES = ['生日快乐，', '祝愿所求皆所愿，', '所行皆坦途。'];

  function buildWish() {
    var el = $('#wishText');
    el.innerHTML = '';
    var idx = 0;
    WISH_LINES.forEach(function (line, li) {
      Array.prototype.forEach.call(line, function (ch) {
        var span = document.createElement('span');
        span.textContent = ch;
        span.style.setProperty('--i', idx++);
        el.appendChild(span);
      });
      if (li < WISH_LINES.length - 1) el.appendChild(document.createElement('br'));
    });
  }
  buildWish();

  function revealWish() {
    var el = $('#wishText');
    el.classList.remove('show');
    void el.offsetWidth;
    later(function () { el.classList.add('show'); }, 180);
  }

  /* ================= 许愿蛋糕 ================= */
  function enterCakeScene() {
    showScene('scene-cake');
    var scene = scenes['scene-cake'];
    $('#cakeBig').classList.remove('blown');
    $('#blowBtn').disabled = false;
    scene.classList.remove('enter');
    void scene.offsetWidth;
    scene.classList.add('enter');
  }

  $('#blowBtn').addEventListener('click', function () {
    var big = $('#cakeBig');
    if (big.classList.contains('blown')) return;
    big.classList.add('blown');
    this.disabled = true;
    Sound.blow();
    later(playStar, 1500);
  });

  /* ================= 明星祝福 ================= */
  function playStar() {
    showScene('scene-star');
    var stage = $('#starStage');
    stage.classList.remove('in');
    void stage.offsetWidth;
    later(function () { stage.classList.add('in'); }, 60);
    later(startChat, 1550);
  }

  function startChat() {
    var bubble = $('#scene-star .bubble');
    var textEl = $('#chatText');
    var caret = $('#caret');

    bubble.classList.add('typing');
    textEl.innerHTML = '<i></i><i></i><i></i>';
    caret.classList.remove('on');

    later(function () {
      bubble.classList.remove('typing');
      textEl.innerHTML = '';
      caret.classList.add('on');

      var str = '生日快乐，学业有成，星途璀璨';
      var i = 0;
      var step = function () {
        if (i >= str.length) {
          caret.classList.remove('on');
          return;
        }
        textEl.textContent += str.charAt(i++);
        later(step, 92);
      };
      step();
    }, 950);
  }

  /* ================= 礼盒 & 财神 ================= */
  var coinsEl = $('#coins');
  (function buildCoins() {
    for (var i = 0; i < 20; i++) {
      var c = document.createElement('span');
      c.className = 'coin';
      c.textContent = Math.random() < 0.6 ? '福' : '¥';
      c.style.left = rand(2, 94) + '%';
      c.style.fontSize = rand(11, 16) + 'px';
      c.style.animationDuration = rand(3.2, 6.5) + 's';
      c.style.animationDelay = (-rand(0, 5)) + 's';
      coinsEl.appendChild(c);
    }
  })();

  var flash = $('#flash');
  function screenFlash() {
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');
  }

  function playGift() {
    var scene = scenes['scene-gift'];
    showScene('scene-gift');
    scene.classList.remove('shake', 'open', 'revealed');
    void scene.offsetWidth;
    scene.classList.add('shake');

    later(function () {
      scene.classList.add('open');
      Sound.pop();
      var cx = W / 2;
      var cy = H * 0.46;
      explode(cx, cy, 45, 130, 10);
      explode(cx, cy, 350, 90, 8.5);
      explode(cx, cy, 15, 70, 6.5);
      screenFlash();
    }, 1000);

    later(function () {
      scene.classList.add('revealed');
    }, 1720);
  }

  /* ================= 返回 ================= */
  $$('[data-back]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      clearTimers();
      stopFireworks();
      particles.length = 0;
      fx.clearRect(0, 0, W, H);

      home.classList.remove('choosing');
      $$('.cake-btn').forEach(function (b) { b.classList.remove('vanishing'); });

      scenes['scene-wish'].classList.remove('active');
      $('#wishText').classList.remove('show');

      scenes['scene-cake'].classList.remove('enter');
      $('#cakeBig').classList.remove('blown');
      $('#blowBtn').disabled = false;

      $('#starStage').classList.remove('in');
      $('#chatText').textContent = '';
      $('#caret').classList.remove('on');
      $('#scene-star .bubble').classList.remove('typing');

      scenes['scene-gift'].classList.remove('shake', 'open', 'revealed');

      showScene('scene-home');
    });
  });
})();
