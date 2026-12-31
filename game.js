(function () {
  "use strict";
  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  var scoreVal = document.getElementById("scoreVal");
  var comboVal = document.getElementById("comboVal");
  var bestVal = document.getElementById("bestVal");
  var polPill = document.getElementById("polPill");
  var hpVal = document.getElementById("hpVal");
  var muteBtn = document.getElementById("muteBtn");
  var startOverlay = document.getElementById("startOverlay");
  var overOverlay = document.getElementById("overOverlay");
  var playBtn = document.getElementById("playBtn");
  var retryBtn = document.getElementById("retryBtn");
  var reviveBtn = document.getElementById("reviveBtn");
  var fScore = document.getElementById("fScore");
  var fBest = document.getElementById("fBest");
  var THUMB_MODE = window.location.search.indexOf("thumb=1") !== -1;

  var BEST_KEY = "magnet_catch_best_v1";
  var bestScore = 0;
  try { bestScore = parseInt(window.localStorage.getItem(BEST_KEY) || "0", 10) || 0; } catch (e) {}
  bestVal.textContent = String(bestScore);

  var audioCtx = null;
  var muted = false;
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    if (!audioCtx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
    var t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  muteBtn.addEventListener("click", function () { muted = !muted; muteBtn.textContent = muted ? "SFX OFF" : "SFX ON"; });

  var viewW = 1280, viewH = 720;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth || 1280;
    viewH = canvas.clientHeight || window.innerHeight || 720;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  var state = "start", core = { x: 640, y: 360, r: 28, pol: 1, hp: 3, inv: 0 };
  var score = 0, combo = 1, items = [], sparks = [], spawnCd = 0, revivedOnce = false, runs = 0;

  function updateHud() {
    scoreVal.textContent = String(score);
    comboVal.textContent = "x" + combo;
    if (score > bestScore) { bestScore = score; bestVal.textContent = String(bestScore); }
    polPill.textContent = core.pol === 1 ? "POLARITY: ATTRACT" : "POLARITY: REPEL";
    polPill.style.color = core.pol === 1 ? "#22d3ee" : "#fb7185";
    var h = ""; for (var i = 0; i < core.hp; i++) h += "♥"; hpVal.textContent = h || "—";
  }

  function spawnItem() {
    var a = Math.random() * Math.PI * 2;
    var dist = Math.hypot(viewW, viewH) * 0.54;
    var isMine = Math.random() < 0.36;
    var sx = viewW * 0.5 + Math.cos(a) * dist;
    var sy = viewH * 0.5 + Math.sin(a) * dist;
    var ang = Math.atan2(core.y - sy, core.x - sx) + (Math.random() - 0.5) * 0.5;
    var spd = 95 + Math.min(130, score * 0.02);
    items.push({ x: sx, y: sy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: isMine ? 14 : 11, mine: isMine });
  }

  function startGame() {
    core = { x: viewW * 0.5, y: viewH * 0.52, r: 28, pol: 1, hp: 3, inv: 1.2 };
    score = 0; combo = 1; items = []; sparks = []; spawnCd = 0.4; revivedOnce = false; runs += 1;
    state = "playing"; startOverlay.classList.add("hidden"); overOverlay.classList.add("hidden"); updateHud();
  }

  function endGame() {
    state = "over";
    try { window.localStorage.setItem(BEST_KEY, String(bestScore)); } catch (e) {}
    fScore.textContent = String(score); fBest.textContent = String(bestScore);
    reviveBtn.classList.toggle("hidden", revivedOnce); overOverlay.classList.remove("hidden");
  }

  function flipPolarity() {
    if (state !== "playing") return;
    core.pol *= -1;
    tone(core.pol === 1 ? 520 : 280, 0.09, "triangle", 0.08, core.pol === 1 ? 740 : 190);
    updateHud();
  }

  playBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", function () {
    if (runs % 3 === 0 && window.PlayDeskAds) window.PlayDeskAds.request("interstitial", "restart", startGame);
    else startGame();
  });
  reviveBtn.addEventListener("click", function () {
    if (revivedOnce) return;
    var go = function () { revivedOnce = true; core.hp = 2; core.inv = 2.0; items = []; state = "playing"; overOverlay.classList.add("hidden"); updateHud(); };
    if (window.PlayDeskAds) window.PlayDeskAds.request("rewarded", "revive", go); else go();
  });

  canvas.addEventListener("pointermove", function (e) {
    if (state !== "playing") return;
    var r = canvas.getBoundingClientRect();
    core.x = Math.max(40, Math.min(viewW - 40, e.clientX - r.left));
    core.y = Math.max(60, Math.min(viewH - 40, e.clientY - r.top));
  });
  canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); flipPolarity(); });
  window.addEventListener("keydown", function (e) {
    if (e.code === "Space") { e.preventDefault(); if (state === "start") startGame(); else flipPolarity(); }
  });

  function update(dt) {
    for (var s = sparks.length - 1; s >= 0; s--) {
      sparks[s].x += sparks[s].vx * dt; sparks[s].y += sparks[s].vy * dt; sparks[s].life -= dt;
      if (sparks[s].life <= 0) sparks.splice(s, 1);
    }
    if (state !== "playing") return;
    if (core.inv > 0) core.inv -= dt;
    spawnCd -= dt;
    if (spawnCd <= 0) { spawnItem(); spawnCd = Math.max(0.28, 0.72 - score * 0.00008); }

    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      var dx = core.x - it.x, dy = core.y - it.y;
      var d = Math.hypot(dx, dy) || 1;
      if (d < 250) {
        var force = (core.pol === 1 ? 1 : -1.55) * (48000 / Math.max(1200, d * d));
        it.vx += (dx / d) * force * dt * 10;
        it.vy += (dy / d) * force * dt * 10;
      }
      it.x += it.vx * dt; it.y += it.vy * dt;
      if (d < core.r + it.r) {
        if (it.mine) {
          if (core.inv <= 0) {
            core.hp -= 1; core.inv = 1.4; combo = 1;
            tone(140, 0.25, "sawtooth", 0.13, 48);
            for (var k = 0; k < 14; k++) { var a = Math.random() * Math.PI * 2; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, life: 0.35, col: "#fb7185" }); }
            items.splice(i, 1); updateHud();
            if (core.hp <= 0) { endGame(); return; }
            continue;
          }
        } else {
          score += 25 * combo; combo = Math.min(8, combo + 1);
          tone(520 + combo * 55, 0.1, "sine", 0.09, 820 + combo * 55);
          for (var m = 0; m < 8; m++) { var a2 = Math.random() * Math.PI * 2; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a2) * 140, vy: Math.sin(a2) * 140, life: 0.3, col: "#fde047" }); }
          items.splice(i, 1); updateHud(); continue;
        }
      }
      if (it.x < -120 || it.x > viewW + 120 || it.y < -120 || it.y > viewH + 120) items.splice(i, 1);
    }
  }

  function render() {
    ctx.fillStyle = "#060916";
    ctx.fillRect(0, 0, viewW, viewH);

    /* Magnetic field rings */
    var fCol = core.pol === 1 ? "rgba(34, 211, 238, " : "rgba(251, 113, 133, ";
    for (var r = 75; r <= 225; r += 75) {
      ctx.strokeStyle = fCol + (0.28 - r * 0.0008) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(core.x, core.y, r, 0, Math.PI * 2); ctx.stroke();
    }

    /* Items */
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.mine) {
        ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffe4e6"; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    /* Core */
    ctx.fillStyle = core.pol === 1 ? "#0e7490" : "#9f1239";
    ctx.strokeStyle = core.pol === 1 ? "#22d3ee" : "#fb7185";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(core.x, core.y, core.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 22px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(core.pol === 1 ? "+" : "−", core.x, core.y + 1);

    for (var s = 0; s < sparks.length; s++) {
      ctx.globalAlpha = Math.max(0, sparks[s].life * 2.8);
      ctx.fillStyle = sparks[s].col;
      ctx.beginPath(); ctx.arc(sparks[s].x, sparks[s].y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!THUMB_MODE) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  if (THUMB_MODE) {
    resize(); state = "playing"; startOverlay.classList.add("hidden"); overOverlay.classList.add("hidden");
    core = { x: viewW * 0.5, y: viewH * 0.52, r: 30, pol: 1, hp: 3, inv: 0 };
    score = 3250; combo = 6;
    items = [
      { x: core.x - 130, y: core.y - 80, r: 12, mine: false }, { x: core.x + 150, y: core.y - 60, r: 12, mine: false },
      { x: core.x + 95, y: core.y + 120, r: 12, mine: false }, { x: core.x - 190, y: core.y + 100, r: 15, mine: true },
      { x: core.x + 220, y: core.y - 140, r: 15, mine: true }
    ];
    updateHud(); requestAnimationFrame(loop);
  } else { requestAnimationFrame(loop); }
})();
