var SnakeRender = (function () {
  "use strict";

  var trail = [];
  var particles = [];
  var parallax = { x: 0, y: 0 };
  var shake = 0;
  var shakeT = 0;
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  var COLORS = {
    food: "#ff5a7a",
    shield: "#79b8ff",
    shrink: "#ffc857",
    slow: "#c79bff",
    snake: "#d6ff4a",
    head: "#f7ffe1",
    die: "#f4f6fb",
  };

  function reduced() {
    return reduceQuery.matches;
  }

  function reset() {
    trail = [];
    particles = [];
    parallax = { x: 0, y: 0 };
    shake = 0;
    shakeT = 0;
  }

  function bump() {
    shake = 1;
  }

  function burst(cellX, cellY, color) {
    var count = reduced() ? 6 : 14;
    var i;
    for (i = 0; i < count; i += 1) {
      var angle = Math.random() * Math.PI * 2;
      var speed = reduced() ? 0 : 1.2 + Math.random() * 2.4;
      particles.push({
        x: cellX + 0.5,
        y: cellY + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: color,
        size: 0.12 + Math.random() * 0.16,
        round: i % 2 === 0,
      });
    }
  }

  function update(dt, dir, follow) {
    var sec = dt / 1000;
    shakeT += sec;
    if (shake > 0) {
      shake = Math.max(0, shake - sec * 2.4);
    }
    var i;
    for (i = particles.length - 1; i >= 0; i -= 1) {
      var p = particles[i];
      p.life -= sec / 0.5;
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      var drag = Math.exp(-2.2 * sec);
      p.vx *= drag;
      p.vy *= drag;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
    for (i = trail.length - 1; i >= 0; i -= 1) {
      trail[i].life -= sec / 0.42;
      if (trail[i].life <= 0) {
        trail.splice(i, 1);
      }
    }
    if (follow && !reduced()) {
      var targetX = dir.x * 26;
      var targetY = dir.y * 26;
      var blend = Math.min(1, sec * 3);
      parallax.x += (targetX - parallax.x) * blend;
      parallax.y += (targetY - parallax.y) * blend;
    }
  }

  function layout(width, height) {
    var pad = Math.max(16, Math.min(width, height) * 0.045);
    var cell = Math.min(
      (width - pad * 2) / SnakeGame.COLS,
      (height - pad * 2) / SnakeGame.ROWS
    );
    var boardW = cell * SnakeGame.COLS;
    var boardH = cell * SnakeGame.ROWS;
    return {
      cell: cell,
      ox: (width - boardW) / 2,
      oy: (height - boardH) / 2,
    };
  }

  function point(state, index, t, box) {
    var to = state.snake[index];
    var from = state.prevSnake && state.prevSnake[index] ? state.prevSnake[index] : to;
    var x = from.x + (to.x - from.x) * t;
    var y = from.y + (to.y - from.y) * t;
    return {
      x: box.ox + (x + 0.5) * box.cell,
      y: box.oy + (y + 0.5) * box.cell,
    };
  }

  function cellCenter(box, x, y) {
    return {
      x: box.ox + (x + 0.5) * box.cell,
      y: box.oy + (y + 0.5) * box.cell,
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawBackground(ctx, width, height, box) {
    ctx.fillStyle = "#12151c";
    ctx.fillRect(0, 0, width, height);

    var far = reduced() ? 0 : 0.35;
    ctx.save();
    ctx.translate(parallax.x * far, parallax.y * far);
    ctx.strokeStyle = "rgba(214, 255, 74, 0.08)";
    ctx.lineWidth = 2;
    var circles = [
      { x: width * 0.2, y: height * 0.25, r: width * 0.18 },
      { x: width * 0.78, y: height * 0.3, r: width * 0.1 },
      { x: width * 0.62, y: height * 0.78, r: width * 0.16 },
    ];
    var i;
    for (i = 0; i < circles.length; i += 1) {
      ctx.beginPath();
      ctx.arc(circles[i].x, circles[i].y, circles[i].r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    var near = reduced() ? 0 : 1;
    ctx.save();
    ctx.translate(parallax.x * near, parallax.y * near);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
    ctx.lineWidth = 1;
    var gap = 56;
    var span = width + height;
    for (i = -span; i < span; i += gap) {
      ctx.beginPath();
      ctx.moveTo(i, -40);
      ctx.lineTo(i + height, height + 40);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 1;
    var x;
    var y;
    for (x = 0; x <= SnakeGame.COLS; x += 1) {
      ctx.beginPath();
      ctx.moveTo(box.ox + x * box.cell, box.oy);
      ctx.lineTo(box.ox + x * box.cell, box.oy + SnakeGame.ROWS * box.cell);
      ctx.stroke();
    }
    for (y = 0; y <= SnakeGame.ROWS; y += 1) {
      ctx.beginPath();
      ctx.moveTo(box.ox, box.oy + y * box.cell);
      ctx.lineTo(box.ox + SnakeGame.COLS * box.cell, box.oy + y * box.cell);
      ctx.stroke();
    }
  }

  function drawFood(ctx, state, box, now) {
    if (!state.food) {
      return;
    }
    var pulse = 1 + Math.sin(now / 280) * 0.06;
    var center = cellCenter(box, state.food.x, state.food.y);
    var radius = box.cell * 0.28 * pulse;
    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 90, 122, 0.22)";
    ctx.arc(center.x, center.y, radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = COLORS.food;
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPower(ctx, state, box, now) {
    if (!state.power) {
      return;
    }
    var center = cellCenter(box, state.power.x, state.power.y);
    var bob = Math.sin(now / 320 + 1) * box.cell * 0.04;
    var y = center.y + bob;
    var r = box.cell * 0.3;
    ctx.fillStyle = COLORS[state.power.type] || COLORS.slow;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = Math.max(2, box.cell * 0.07);
    if (state.power.type === "shield") {
      ctx.beginPath();
      ctx.arc(center.x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.power.type === "shrink") {
      ctx.beginPath();
      ctx.moveTo(center.x, y - r);
      ctx.lineTo(center.x + r, y);
      ctx.lineTo(center.x, y + r);
      ctx.lineTo(center.x - r, y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(center.x, y - r);
      ctx.lineTo(center.x + r * 0.92, y + r * 0.72);
      ctx.lineTo(center.x - r * 0.92, y + r * 0.72);
      ctx.closePath();
      ctx.fill();
    }
  }

function drawSnake(ctx, state, box, t, playing) {
  var points = [];
  var i;
  for (i = state.snake.length - 1; i >= 0; i -= 1) {
    points.push(point(state, i, t, box));
  }
  var head = points[points.length - 1];
  if (playing && !reduced()) {
    trail.push({ x: head.x, y: head.y, life: 1 });
    if (trail.length > 26) {
      trail.shift();
    }
  }
  for (i = 0; i < trail.length; i += 1) {
    var mark = trail[i];
    ctx.beginPath();
    ctx.fillStyle = "rgba(214, 255, 74, " + (0.2 * mark.life).toFixed(3) + ")";
    ctx.arc(mark.x, mark.y, box.cell * 0.28 * mark.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = box.cell * 0.72;
  ctx.strokeStyle = COLORS.snake;
  ctx.stroke();
  ctx.beginPath();
  ctx.fillStyle = COLORS.head;
  ctx.arc(head.x, head.y, box.cell * 0.4, 0, Math.PI * 2);
  ctx.fill();
  var eye = box.cell * 0.11;
  ctx.beginPath();
  ctx.fillStyle = "#1a1c12";
  ctx.arc(head.x + state.dir.x * eye, head.y + state.dir.y * eye, box.cell * 0.11, 0, Math.PI * 2);
  ctx.fill();
  if (state.shield) {
    ctx.beginPath();
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = Math.max(2, box.cell * 0.07);
    ctx.arc(head.x, head.y, box.cell * 0.58, 0, Math.PI * 2);
    ctx.stroke();
  }
}

  function drawParticles(ctx, box) {
    var i;
    for (i = 0; i < particles.length; i += 1) {
      var p = particles[i];
      var center = cellCenter(box, p.x - 0.5, p.y - 0.5);
      var size = box.cell * p.size * p.life;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(center.x, center.y, size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        roundRect(ctx, center.x - size, center.y - size, size * 2, size * 2, size * 0.4);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw(ctx, canvas, cssWidth, cssHeight, dpr, state, t, playing, now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var box = layout(cssWidth, cssHeight);
    var amp = reduced() ? 0 : shake * Math.min(box.cell * 0.45, 12);
    var sx = Math.sin(shakeT * 46) * amp;
    var sy = Math.cos(shakeT * 34) * amp * 0.65;
    ctx.save();
    ctx.translate(sx, sy);
    drawBackground(ctx, cssWidth, cssHeight, box);
    drawFood(ctx, state, box, now);
    drawPower(ctx, state, box, now);
    drawSnake(ctx, state, box, t, playing);
    drawParticles(ctx, box);
    ctx.restore();
  }

  return {
    COLORS: COLORS,
    reset: reset,
    bump: bump,
    burst: burst,
    update: update,
    draw: draw,
  };
})();
