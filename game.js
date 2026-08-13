(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const scoreEl = document.getElementById('score');
  const livesEl = document.getElementById('lives');
  const levelEl = document.getElementById('level');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText = document.getElementById('overlay-text');
  const overlayBtn = document.getElementById('overlay-btn');

  const BRICK_ROWS = 6;
  const BRICK_COLS = 10;
  const BRICK_W = 70;
  const BRICK_H = 22;
  const BRICK_GAP = 6;
  const BRICK_TOP = 60;
  const BRICK_LEFT = (W - (BRICK_COLS * (BRICK_W + BRICK_GAP) - BRICK_GAP)) / 2;

  const ROW_COLORS = ['#ff5e5e', '#ff9e5e', '#ffe25e', '#8bff5e', '#5ec8ff', '#c15eff'];

  const PADDLE_Y = H - 40;
  const PADDLE_W_BASE = 100;
  const PADDLE_H = 14;
  const BALL_R = 8;

  let paddle, ball, bricks, powerUps;
  let score = 0;
  let lives = 3;
  let level = 1;
  let running = false;
  let paused = false;
  let ballOnPaddle = true;
  let animId = null;

  function makePaddle() {
    return {
      w: PADDLE_W_BASE,
      h: PADDLE_H,
      x: W / 2 - PADDLE_W_BASE / 2,
      y: PADDLE_Y,
      speed: 8,
      expandTimer: 0,
    };
  }

  function makeBall(speedMult) {
    const baseSpeed = 4.2 + (speedMult - 1) * 0.4;
    return {
      x: W / 2,
      y: PADDLE_Y - BALL_R,
      r: BALL_R,
      dx: 0,
      dy: 0,
      speed: baseSpeed,
      slowTimer: 0,
    };
  }

  function buildBricks(lvl) {
    const list = [];
    const rows = Math.min(BRICK_ROWS + Math.floor((lvl - 1) / 2), 8);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        const strength = r < 2 ? 1 : (r < 4 ? (Math.random() < 0.25 + lvl * 0.03 ? 2 : 1) : (Math.random() < 0.15 + lvl * 0.03 ? 3 : 1));
        list.push({
          x: BRICK_LEFT + c * (BRICK_W + BRICK_GAP),
          y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
          w: BRICK_W,
          h: BRICK_H,
          alive: true,
          hp: strength,
          maxHp: strength,
          color: ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    }
    return list;
  }

  function resetLevel(lvl, keepScore) {
    paddle = makePaddle();
    ball = makeBall(lvl);
    bricks = buildBricks(lvl);
    powerUps = [];
    ballOnPaddle = true;
    if (!keepScore) score = 0;
    levelEl.textContent = lvl;
    scoreEl.textContent = score;
    livesEl.textContent = lives;
  }

  function showOverlay(title, text, btnLabel) {
    overlayTitle.textContent = title;
    overlayText.innerHTML = text;
    overlayBtn.textContent = btnLabel;
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function startGame() {
    score = 0;
    lives = 3;
    level = 1;
    resetLevel(level, true);
    running = true;
    paused = false;
    hideOverlay();
    if (animId) cancelAnimationFrame(animId);
    loop();
  }

  function launchBall() {
    if (!ballOnPaddle) return;
    ballOnPaddle = false;
    const angle = (-Math.PI / 2) + (Math.random() * 0.5 - 0.25);
    ball.dx = Math.cos(angle) * ball.speed;
    ball.dy = Math.sin(angle) * ball.speed;
  }

  function loseLife() {
    lives--;
    livesEl.textContent = lives;
    if (lives <= 0) {
      running = false;
      showOverlay('GAME OVER', `Você fez <b>${score}</b> pontos.<br>Tente novamente!`, 'Jogar Novamente');
      return;
    }
    paddle = makePaddle();
    ball = makeBall(level);
    ballOnPaddle = true;
  }

  function nextLevel() {
    level++;
    resetLevel(level, true);
    showOverlay(`FASE ${level}`, 'Prepare-se para a próxima fase!', 'Continuar');
    running = true;
    paused = true;
  }

  function checkWinCondition() {
    return bricks.every(b => !b.alive);
  }

  function spawnPowerUp(brick) {
    if (Math.random() > 0.18) return;
    const types = ['expand', 'life', 'slow'];
    const type = types[Math.floor(Math.random() * types.length)];
    powerUps.push({
      x: brick.x + brick.w / 2,
      y: brick.y + brick.h / 2,
      r: 9,
      dy: 2.2,
      type,
    });
  }

  function applyPowerUp(type) {
    if (type === 'expand') {
      paddle.w = PADDLE_W_BASE * 1.6;
      paddle.expandTimer = 600;
    } else if (type === 'life') {
      lives++;
      livesEl.textContent = lives;
    } else if (type === 'slow') {
      ball.slowTimer = 400;
    }
  }

  function rectCircleCollide(cx, cy, r, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) < r * r;
  }

  function update() {
    if (paddle.expandTimer > 0) {
      paddle.expandTimer--;
      if (paddle.expandTimer === 0) paddle.w = PADDLE_W_BASE;
    }

    // paddle keyboard movement
    if (keys.left) paddle.x -= paddle.speed;
    if (keys.right) paddle.x += paddle.speed;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

    if (ballOnPaddle) {
      ball.x = paddle.x + paddle.w / 2;
      ball.y = paddle.y - ball.r;
      return;
    }

    let speedFactor = 1;
    if (ball.slowTimer > 0) {
      ball.slowTimer--;
      speedFactor = 0.6;
    }

    ball.x += ball.dx * speedFactor;
    ball.y += ball.dy * speedFactor;

    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.dx *= -1;
    } else if (ball.x + ball.r > W) {
      ball.x = W - ball.r;
      ball.dx *= -1;
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.dy *= -1;
    }

    if (ball.y - ball.r > H) {
      loseLife();
      return;
    }

    // paddle collision
    if (rectCircleCollide(ball.x, ball.y, ball.r, paddle.x, paddle.y, paddle.w, paddle.h) && ball.dy > 0) {
      const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const angle = hitPos * (Math.PI / 3);
      const speed = Math.hypot(ball.dx, ball.dy);
      ball.dx = Math.sin(angle) * speed;
      ball.dy = -Math.abs(Math.cos(angle) * speed);
      ball.y = paddle.y - ball.r - 1;
    }

    // brick collisions
    for (const b of bricks) {
      if (!b.alive) continue;
      if (rectCircleCollide(ball.x, ball.y, ball.r, b.x, b.y, b.w, b.h)) {
        const overlapLeft = ball.x + ball.r - b.x;
        const overlapRight = b.x + b.w - (ball.x - ball.r);
        const overlapTop = ball.y + ball.r - b.y;
        const overlapBottom = b.y + b.h - (ball.y - ball.r);
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapLeft || minOverlap === overlapRight) {
          ball.dx *= -1;
        } else {
          ball.dy *= -1;
        }
        b.hp--;
        if (b.hp <= 0) {
          b.alive = false;
          score += 10 * b.maxHp;
          spawnPowerUp(b);
        } else {
          score += 5;
        }
        scoreEl.textContent = score;
        break;
      }
    }

    // powerups
    for (let i = powerUps.length - 1; i >= 0; i--) {
      const p = powerUps[i];
      p.y += p.dy;
      if (rectCircleCollide(p.x, p.y, p.r, paddle.x, paddle.y, paddle.w, paddle.h)) {
        applyPowerUp(p.type);
        powerUps.splice(i, 1);
        continue;
      }
      if (p.y - p.r > H) powerUps.splice(i, 1);
    }

    if (checkWinCondition()) {
      if (level >= 5) {
        running = false;
        showOverlay('VOCÊ VENCEU!', `Parabéns! Pontuação final: <b>${score}</b>`, 'Jogar Novamente');
      } else {
        nextLevel();
      }
    }
  }

  function drawBackground() {
    ctx.fillStyle = '#0a0715';
    ctx.fillRect(0, 0, W, H);
  }

  function drawBricks() {
    for (const b of bricks) {
      if (!b.alive) continue;
      const alpha = 0.5 + 0.5 * (b.hp / b.maxHp);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.globalAlpha = 1;
      if (b.maxHp > 1) {
        ctx.fillStyle = '#05030a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.hp, b.x + b.w / 2, b.y + b.h / 2);
      }
    }
  }

  function drawPaddle() {
    const grad = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0);
    grad.addColorStop(0, '#7cf3ff');
    grad.addColorStop(1, '#ff5ea8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 7);
    ctx.fill();
  }

  function drawBall() {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe25e';
    ctx.shadowColor = '#ffe25e';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawPowerUps() {
    for (const p of powerUps) {
      let color = '#8bff5e';
      let label = '+';
      if (p.type === 'life') { color = '#ff5ea8'; label = '♥'; }
      if (p.type === 'slow') { color = '#5ec8ff'; label = '~'; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = '#05030a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y);
    }
  }

  function draw() {
    drawBackground();
    drawBricks();
    drawPaddle();
    drawBall();
    drawPowerUps();

    if (paused && running) {
      ctx.fillStyle = 'rgba(5,3,10,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffe25e';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSADO', W / 2, H / 2);
    }
  }

  function loop() {
    if (running && !paused) {
      update();
    }
    draw();
    if (running) {
      animId = requestAnimationFrame(loop);
    }
  }

  const keys = { left: false, right: false };

  document.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (running && !paused) launchBall();
    }
    if (e.code === 'KeyP') {
      if (running) paused = !paused;
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'ArrowRight') keys.right = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scale = W / rect.width;
    const mx = (e.clientX - rect.left) * scale;
    if (paddle) {
      paddle.x = Math.max(0, Math.min(W - paddle.w, mx - paddle.w / 2));
    }
  });

  canvas.addEventListener('click', () => {
    if (running && !paused) launchBall();
  });

  overlayBtn.addEventListener('click', () => {
    if (overlayBtn.textContent === 'Continuar') {
      paused = false;
      hideOverlay();
      if (!animId) loop();
    } else {
      startGame();
    }
  });

  // initial state
  paddle = makePaddle();
  ball = makeBall(1);
  bricks = buildBricks(1);
  powerUps = [];
  draw();
  showOverlay('ARKANOIDE', 'Use as setas ou o mouse para mover a raquete.<br>Pressione ESPAÇO ou clique para lançar a bola.', 'Iniciar Jogo');
})();
