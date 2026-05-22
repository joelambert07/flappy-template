(() => {
  // ============================================================
  // CONFIG — edit anything in here to re-brand the game.
  // ============================================================
  const CONFIG = {
    // Text shown on the menu / death screens.
    titleLine1: 'FLAPPY',
    titleLine2: 'GAME',
    startPrompt: 'tap to start',
    retryPrompt: 'tap to retry',
    deathHeadline: 'GAME OVER',
    deathSubLine1: 'Nice try,',
    deathSubLine2: 'player!',
    scoreLabelPlaying: '',           // e.g. 'pts' — empty hides the unit in the HUD
    scoreLabelDeath: 'points scored',
    bestLabel: 'best',
    tagline: "tap to flap. don't crash.",
    storageKey: 'flappy-template-best',

    // Colour palette — change these to re-skin the whole game.
    bgTop: '#1c2533',
    bgMid: '#2c3a5a',
    bgBottom: '#4a6080',
    skyStrip: '#0e1726',
    ground: '#2a1f12',
    groundLine: '#5a3018',
    titleTop: '#ffe066',
    titleBottom: '#7dd3fc',
    deathHeadlineColor: '#ff5d5d',
    deathSubLine1Color: '#ffe066',
    deathSubLine2Color: '#a3e635',

    // Character — drawn as a simple coloured blob (no eyes / no image).
    charFill: '#f59e0b',
    charStroke: '#92400e',
    charHaloColor: '#fbbf24',   // soft outer glow, set to 'transparent' to disable
    charWidth: 60,
    charHeight: 60,

    // Obstacles — rectangular pillars, top and bottom of a vertical gap.
    obstacleFill1: '#34d399',
    obstacleFill2: '#10b981',
    obstacleStroke: '#064e3b',
    obstacleWidth: 64,

    // Tuning. Speeds are pixels-per-frame at 60fps; gap is the vertical gap
    // size between top and bottom pillars in pixels.
    gravity: 0.42,
    flapVelocity: -7.2,
    startSpeed: 2.2,
    startGap: 220,
    obstacleSpacing: 290,
    deathCooldownMs: 900,   // ignore taps for this long after dying

    // Difficulty ramp. Easy until `easyUntilScore`, then ramps to full by
    // `ramp​PeakScore`. Speed/gap interpolate linearly between start and peak.
    easyUntilScore: 15,
    rampPeakScore: 50,
    peakSpeed: 3.4,
    peakGap: 175,
    extremeBias: 1.5,       // 0 = uniform gap placement; higher = pushes gaps to top/bottom
  };
  // ============================================================

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 400;
  const H = 720;

  function resize() {
    const ratio = W / H;
    let cw = window.innerWidth;
    let ch = window.innerHeight;
    if (cw / ch > ratio) cw = ch * ratio;
    else ch = cw / ratio;
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';

    // High-DPI: scale backing store so everything is crisp on retina.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- State ----------
  let state = 'menu';
  let score = 0;
  let bestScore = parseInt(localStorage.getItem(CONFIG.storageKey) || '0', 10) || 0;
  let dieAt = 0;            // performance.now() timestamp of death (for cooldown)

  const GROUND_H = 50;
  const player = { x: W * 0.30, y: H * 0.45, vy: 0 };
  let obstacles = [];
  let scrollT = 0;

  // ---------- Difficulty ----------
  function difficulty() {
    if (score < CONFIG.easyUntilScore) return 0;
    return Math.min(1, (score - CONFIG.easyUntilScore) / (CONFIG.rampPeakScore - CONFIG.easyUntilScore));
  }
  function currentSpeed() {
    return CONFIG.startSpeed + difficulty() * (CONFIG.peakSpeed - CONFIG.startSpeed);
  }
  function currentGap() {
    return CONFIG.startGap + difficulty() * (CONFIG.peakGap - CONFIG.startGap);
  }

  // ---------- Obstacles ----------
  function makeObstacle(x) {
    const gap = currentGap();
    const minTop = 70;
    const maxTop = H - GROUND_H - gap - 80;
    let r = Math.random();
    const d = difficulty();
    if (d > 0 && CONFIG.extremeBias > 0) {
      // Bias placement to extremes (top/bottom) as difficulty rises.
      const sign = r < 0.5 ? -1 : 1;
      const dist = Math.abs(r - 0.5);
      const boosted = Math.min(0.5, dist * (1 + d * CONFIG.extremeBias));
      r = 0.5 + sign * boosted;
    }
    const topH = minTop + r * (maxTop - minTop);
    return { x, topH, gap, passed: false, seed: Math.random() * 1000 };
  }

  function spawnInitialObstacles() {
    obstacles = [];
    for (let i = 0; i < 6; i++) {
      obstacles.push(makeObstacle(W + 80 + i * CONFIG.obstacleSpacing));
    }
  }

  function reset() {
    player.y = H * 0.45;
    player.vy = 0;
    score = 0;
    spawnInitialObstacles();
  }

  function flap() {
    if (state === 'menu') { state = 'playing'; reset(); }
    else if (state === 'playing') player.vy = CONFIG.flapVelocity;
    else if (state === 'dead') {
      // Ignore taps during the death cooldown so the user doesn't dismiss it
      // by accident while still mid-flap.
      if (performance.now() - dieAt > CONFIG.deathCooldownMs) state = 'menu';
    }
  }

  function die() {
    if (state !== 'playing') return;
    state = 'dead';
    dieAt = performance.now();
    if (score > bestScore) {
      bestScore = score;
      try { localStorage.setItem(CONFIG.storageKey, String(bestScore)); } catch (e) {}
    }
  }

  // ---------- Update ----------
  function update(dt) {
    scrollT += dt;
    if (state !== 'playing') return;

    player.vy += CONFIG.gravity;
    player.y += player.vy;

    const speed = currentSpeed();
    for (const o of obstacles) o.x -= speed;
    while (obstacles.length && obstacles[0].x < -CONFIG.obstacleWidth - 40) obstacles.shift();
    while (obstacles.length && obstacles[obstacles.length - 1].x < W + CONFIG.obstacleSpacing) {
      obstacles.push(makeObstacle(obstacles[obstacles.length - 1].x + CONFIG.obstacleSpacing));
    }

    const topY = player.y - CONFIG.charHeight * 0.42;
    const botY = player.y + CONFIG.charHeight * 0.42;
    const halfW = CONFIG.charWidth * 0.4;

    for (const o of obstacles) {
      if (!o.passed && o.x + CONFIG.obstacleWidth < player.x) {
        o.passed = true;
        score++;
      }
      if (player.x + halfW > o.x && player.x - halfW < o.x + CONFIG.obstacleWidth) {
        if (topY < o.topH || botY > o.topH + o.gap) die();
      }
    }

    if (botY > H - GROUND_H) die();
    if (topY < 0) { player.y = CONFIG.charHeight * 0.42; player.vy = 0; }
  }

  // ---------- Background ----------
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, CONFIG.bgTop);
    g.addColorStop(0.55, CONFIG.bgMid);
    g.addColorStop(1, CONFIG.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Skyline strip
    ctx.fillStyle = CONFIG.skyStrip;
    const skyY = H - GROUND_H - 60;
    ctx.fillRect(0, skyY, W, 60);

    // Ground
    ctx.fillStyle = CONFIG.ground;
    ctx.fillRect(0, H - GROUND_H, W, GROUND_H);
    ctx.strokeStyle = CONFIG.groundLine;
    ctx.lineWidth = 2;
    const planks = (scrollT * currentSpeed()) % 60;
    for (let x = -planks; x < W + 60; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, H - GROUND_H + 8);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, H - GROUND_H);
    ctx.lineTo(W, H - GROUND_H);
    ctx.stroke();
  }

  // ---------- Obstacles ----------
  function drawObstacle(o) {
    drawPillar(o, true);   // top pillar
    drawPillar(o, false);  // bottom pillar
  }

  function drawPillar(o, top) {
    const x = o.x;
    let y, h;
    if (top) { y = 0; h = o.topH; }
    else { y = o.topH + o.gap; h = H - GROUND_H - y; }
    if (h < 30) return;
    const w = CONFIG.obstacleWidth;

    // Pillar body
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, CONFIG.obstacleFill1);
    g.addColorStop(1, CONFIG.obstacleFill2);
    ctx.fillStyle = g;
    ctx.strokeStyle = CONFIG.obstacleStroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();

    // Cap on the inner end (gap-facing) for a Flappy-style look
    const capH = 18;
    const capY = top ? (y + h - capH) : y;
    const capX = x - 4;
    const capW = w + 8;
    ctx.fillStyle = CONFIG.obstacleFill2;
    ctx.beginPath();
    ctx.rect(capX, capY, capW, capH);
    ctx.fill();
    ctx.stroke();
  }

  // ---------- Character ----------
  function drawCharacter(cx, cy, vy, dead) {
    let rot = Math.max(-0.35, Math.min(0.9, vy * 0.06));
    if (dead) rot = Math.PI * 0.55;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Soft halo
    if (CONFIG.charHaloColor && CONFIG.charHaloColor !== 'transparent') {
      ctx.save();
      ctx.shadowColor = CONFIG.charHaloColor;
      ctx.shadowBlur = 14;
      ctx.fillStyle = CONFIG.charFill;
      ctx.beginPath();
      ctx.ellipse(0, 0, CONFIG.charWidth * 0.5, CONFIG.charHeight * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Body
    ctx.fillStyle = CONFIG.charFill;
    ctx.strokeStyle = CONFIG.charStroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, CONFIG.charWidth * 0.5, CONFIG.charHeight * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle top highlight to give it a touch of dimension
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(-CONFIG.charWidth * 0.12, -CONFIG.charHeight * 0.18, CONFIG.charWidth * 0.22, CONFIG.charHeight * 0.10, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ---------- HUD / screens ----------
  function drawHUD() {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    const label = CONFIG.scoreLabelPlaying ? ` ${CONFIG.scoreLabelPlaying}` : '';
    ctx.fillText(`${score}${label}`, W / 2, 56);
    ctx.restore();
  }

  function drawMenu() {
    ctx.fillStyle = 'rgba(10, 10, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;

    ctx.fillStyle = CONFIG.titleTop;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(CONFIG.titleLine1, W / 2, 130);
    ctx.fillStyle = CONFIG.titleBottom;
    ctx.fillText(CONFIG.titleLine2, W / 2, 185);

    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(CONFIG.startPrompt, W / 2, 230);

    ctx.fillStyle = '#ffd';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`${CONFIG.bestLabel}: ${bestScore}`, W / 2, H - 90);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(CONFIG.tagline, W / 2, H - 70);
    ctx.restore();

    drawCharacter(W / 2, H * 0.58, 0, false);
  }

  function drawDeath() {
    ctx.fillStyle = 'rgba(10, 10, 20, 0.78)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;

    ctx.fillStyle = CONFIG.deathHeadlineColor;
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText(CONFIG.deathHeadline, W / 2, 110);
    ctx.restore();

    // Slumped character in the middle.
    drawCharacter(W / 2, H * 0.45, 0, true);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;

    ctx.fillStyle = CONFIG.deathSubLine1Color;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(CONFIG.deathSubLine1, W / 2, H * 0.45 + 100);
    ctx.fillStyle = CONFIG.deathSubLine2Color;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(CONFIG.deathSubLine2, W / 2, H * 0.45 + 130);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${score} ${CONFIG.scoreLabelDeath}`, W / 2, H - 110);

    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd';
    ctx.fillText(`${CONFIG.bestLabel}: ${bestScore}`, W / 2, H - 85);

    // Subtle cue while the cooldown is active
    const cooled = performance.now() - dieAt > CONFIG.deathCooldownMs;
    ctx.fillStyle = cooled ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(CONFIG.retryPrompt, W / 2, H - 50);
    ctx.restore();
  }

  // ---------- Loop ----------
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(33, now - lastT);
    lastT = now;
    update(dt);

    drawBackground();
    for (const o of obstacles) drawObstacle(o);

    if (state === 'playing') {
      drawCharacter(player.x, player.y, player.vy, false);
      drawHUD();
    }
    if (state === 'menu') drawMenu();
    if (state === 'dead') drawDeath();

    requestAnimationFrame(frame);
  }

  // ---------- Input ----------
  function onTap(e) {
    if (e.cancelable) e.preventDefault();
    flap();
  }
  document.addEventListener('touchstart', onTap, { passive: false });
  document.addEventListener('mousedown', onTap);
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      flap();
    }
  });

  spawnInitialObstacles();
  requestAnimationFrame(frame);
})();
