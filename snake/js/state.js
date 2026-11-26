var SnakeGame = (function () {
  "use strict";

  var COLS = 21;
  var ROWS = 21;
  var MIN_LENGTH = 3;
  var COMBO_WINDOW = 8000;
  var POWER_EVERY = 15000;
  var POWER_LIFE = 8000;
  var SLOW_MS = 5000;
  var FOODS_PER_LEVEL = 5;
  var POWER_TYPES = ["shield", "shrink", "slow"];

  function copyCell(cell) {
    return { x: cell.x, y: cell.y };
  }

  function opposite(a, b) {
    return a.x === -b.x && a.y === -b.y;
  }

  function raiseBest(state) {
    if (state.score > state.best) {
      state.best = state.score;
    }
  }

  function randomCell(state) {
    var used = Object.create(null);
    var i;
    for (i = 0; i < state.snake.length; i += 1) {
      used[state.snake[i].x + "," + state.snake[i].y] = true;
    }
    if (state.food) {
      used[state.food.x + "," + state.food.y] = true;
    }
    if (state.power) {
      used[state.power.x + "," + state.power.y] = true;
    }
    var open = [];
    var y;
    var x;
    for (y = 0; y < ROWS; y += 1) {
      for (x = 0; x < COLS; x += 1) {
        if (!used[x + "," + y]) {
          open.push({ x: x, y: y });
        }
      }
    }
    if (!open.length) {
      return null;
    }
    return open[Math.floor(Math.random() * open.length)];
  }

  function spawnFood(state) {
    state.food = randomCell(state);
  }

  function create(best) {
    var mid = Math.floor(COLS / 2);
    var snake = [
      { x: mid, y: mid },
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
    ];
    var state = {
      status: "ready",
      snake: snake,
      prevSnake: snake.map(copyCell),
      dir: { x: 1, y: 0 },
      food: null,
      power: null,
      score: 0,
      best: best || 0,
      combo: 1,
      lastEatAt: 0,
      foodsEaten: 0,
      level: 1,
      shield: false,
      slowUntil: 0,
      gameTime: 0,
      nextPowerAt: POWER_EVERY,
      deathReason: "",
    };
    spawnFood(state);
    return state;
  }

  function reset(state) {
    var next = create(state.best);
    var keys = Object.keys(state);
    var i;
    for (i = 0; i < keys.length; i += 1) {
      delete state[keys[i]];
    }
    keys = Object.keys(next);
    for (i = 0; i < keys.length; i += 1) {
      state[keys[i]] = next[keys[i]];
    }
  }

  function speedHz(state) {
    var hz = Math.min(16, 8 + state.level - 1);
    if (state.slowUntil > state.gameTime) {
      hz = Math.max(6, hz - 1);
    }
    return hz;
  }

  function interval(state) {
    return 1000 / speedHz(state);
  }

  function reverseSnake(state) {
    state.snake.reverse();
    var head = state.snake[0];
    var neck = state.snake[1];
    var dx = head.x - neck.x;
    var dy = head.y - neck.y;
    if (dx !== 0 || dy !== 0) {
      state.dir = { x: dx, y: dy };
    }
    state.prevSnake = state.snake.map(copyCell);
  }

  function advance(state, dt) {
    var events = [];
    state.gameTime += dt;
    if (
      state.combo > 1 &&
      state.lastEatAt > 0 &&
      state.gameTime - state.lastEatAt > COMBO_WINDOW
    ) {
      state.combo = 1;
      events.push({ type: "combo-end" });
    }
    if (state.power && state.gameTime - state.power.born >= POWER_LIFE) {
      state.power = null;
    }
    if (state.gameTime >= state.nextPowerAt) {
      state.nextPowerAt = state.gameTime + POWER_EVERY;
      if (!state.power) {
        var cell = randomCell(state);
        if (cell) {
          state.power = {
            type: POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)],
            x: cell.x,
            y: cell.y,
            born: state.gameTime,
          };
          events.push({ type: "spawn", kind: state.power.type });
        }
      }
    }
    return events;
  }

  function tick(state, dir) {
    var events = [];
    if (!dir || opposite(dir, state.dir)) {
      dir = state.dir;
    }
    state.dir = { x: dir.x, y: dir.y };

    var head = state.snake[0];
    var nx = head.x + state.dir.x;
    var ny = head.y + state.dir.y;
    var hitWall = nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS;
    var hitSelf = false;
    if (!hitWall) {
      var limit = state.snake.length - 1;
      var i;
      for (i = 0; i < limit; i += 1) {
        if (state.snake[i].x === nx && state.snake[i].y === ny) {
          hitSelf = true;
          break;
        }
      }
    }

    if (hitWall || hitSelf) {
      if (state.shield) {
        state.shield = false;
        reverseSnake(state);
        events.push({ type: "shield", x: head.x, y: head.y });
        return events;
      }
      state.status = "over";
      state.deathReason = hitWall ? "撞到边界" : "撞到自己";
      events.push({
        type: "die",
        reason: state.deathReason,
        x: head.x,
        y: head.y,
      });
      return events;
    }

    state.prevSnake = state.snake.map(copyCell);
    state.snake.unshift({ x: nx, y: ny });
    var ate = state.food && state.food.x === nx && state.food.y === ny;
    if (!ate) {
      state.snake.pop();
    }

    if (ate) {
      var within =
        state.lastEatAt > 0 && state.gameTime - state.lastEatAt <= COMBO_WINDOW;
      state.combo = within ? Math.min(3, state.combo + 1) : 1;
      state.lastEatAt = state.gameTime;
      state.score += 10 * state.combo;
      state.foodsEaten += 1;
      state.level = 1 + Math.floor(state.foodsEaten / FOODS_PER_LEVEL);
      raiseBest(state);
      var fx = nx;
      var fy = ny;
      spawnFood(state);
      events.push({ type: "eat", x: fx, y: fy, combo: state.combo });
      if (!state.food) {
        state.status = "over";
        state.deathReason = "棋盘已满";
        events.push({ type: "die", reason: state.deathReason, x: nx, y: ny });
        return events;
      }
    }

    if (state.power && state.power.x === nx && state.power.y === ny) {
      var kind = state.power.type;
      state.power = null;
      if (kind === "shield") {
        state.shield = true;
      } else if (kind === "shrink") {
        var extra = state.snake.length - MIN_LENGTH;
        var cut = Math.min(3, Math.max(0, extra));
        if (cut > 0) {
          state.snake.splice(state.snake.length - cut, cut);
        }
        state.prevSnake = state.snake.map(copyCell);
        state.score += 20;
        raiseBest(state);
      } else if (kind === "slow") {
        state.slowUntil = state.gameTime + SLOW_MS;
      }
      events.push({ type: "power", kind: kind, x: nx, y: ny });
    }

    return events;
  }

  return {
    COLS: COLS,
    ROWS: ROWS,
    COMBO_WINDOW: COMBO_WINDOW,
    POWER_EVERY: POWER_EVERY,
    POWER_LIFE: POWER_LIFE,
    create: create,
    reset: reset,
    tick: tick,
    advance: advance,
    interval: interval,
    speedHz: speedHz,
  };
})();
