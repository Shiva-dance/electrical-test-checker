(function () {
  "use strict";

  var BEST_KEY = "snake-geo-best";
  var MUTE_KEY = "snake-geo-muted";

  var canvas = document.getElementById("board");
  var ctx = canvas.getContext("2d");
  var scoreEl = document.getElementById("score");
  var comboEl = document.getElementById("combo");
  var levelEl = document.getElementById("level");
  var bestEl = document.getElementById("best");
  var meterEl = document.getElementById("combo-meter");
  var chipsEl = document.getElementById("chips");
  var liveEl = document.getElementById("live");
  var pauseBtn = document.getElementById("pause-btn");
  var muteBtn = document.getElementById("mute-btn");
  var readyDialog = document.getElementById("dialog-ready");
  var pauseDialog = document.getElementById("dialog-pause");
  var overDialog = document.getElementById("dialog-over");
  var pauseSummary = document.getElementById("pause-summary");
  var overSummary = document.getElementById("over-summary");

  var state = SnakeGame.create(readNumber(BEST_KEY));
  var muted = readNumber(MUTE_KEY) === 1;
  var savedBest = state.best;
  var hudText = "";
  var acc = 0;
  var last = 0;

  SnakeAudio.setMuted(muted);
  renderMute();
  syncHud(true);

  function readNumber(key) {
    try {
      var value = Number(localStorage.getItem(key));
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (error) {
      return 0;
    }
  }

  function persistBest() {
    if (state.best === savedBest) {
      return;
    }
    savedBest = state.best;
    try {
      localStorage.setItem(BEST_KEY, String(state.best));
    } catch (error) {
      savedBest = state.best;
    }
  }

  function renderMute() {
    muteBtn.textContent = muted ? "打开声音" : "关闭声音";
  }

  function summary() {
    return (
      "分数 " +
      state.score +
      " · 连击 ×" +
      state.combo +
      " · 档位 " +
      state.level +
      " · 最高 " +
      state.best
    );
  }

  function syncHud(forceLive) {
    scoreEl.textContent = String(state.score);
    comboEl.textContent = "×" + state.combo;
    levelEl.textContent = String(state.level);
    bestEl.textContent = String(state.best);
    var remain = 0;
    if (state.lastEatAt > 0) {
      remain = Math.max(0, SnakeGame.COMBO_WINDOW - (state.gameTime - state.lastEatAt));
    }
    meterEl.style.transform = "scaleX(" + remain / SnakeGame.COMBO_WINDOW + ")";
    var chips = [];
    if (state.shield) {
      chips.push("护盾");
    }
    if (state.slowUntil > state.gameTime) {
      chips.push("缓速 " + Math.ceil((state.slowUntil - state.gameTime) / 1000) + " 秒");
    }
    var chipText = chips.join("  ");
    if (chipsEl.textContent !== chipText) {
      chipsEl.textContent = chipText;
    }
    var nextHud =
      "分数 " + state.score + "，连击 " + state.combo + "，档位 " + state.level;
    if (forceLive || nextHud !== hudText) {
      hudText = nextHud;
      if (state.status === "playing") {
        liveEl.textContent = nextHud;
      }
    }
    persistBest();
    pauseBtn.disabled = state.status !== "playing";
  }

  function show(dialog) {
    [readyDialog, pauseDialog, overDialog].forEach(function (item) {
      if (item === dialog) {
        if (!item.open) {
          item.showModal();
        }
      } else if (item.open) {
        item.close();
      }
    });
  }

  function closeDialogs() {
    [readyDialog, pauseDialog, overDialog].forEach(function (item) {
      if (item.open) {
        item.close();
      }
    });
  }

  function begin() {
    if (state.status !== "ready") {
      return;
    }
    state.status = "playing";
    acc = 0;
    closeDialogs();
    SnakeAudio.unlock();
    syncHud(true);
    pauseBtn.focus();
  }

  function pause() {
    if (state.status !== "playing") {
      return;
    }
    state.status = "paused";
    acc = 0;
    pauseSummary.textContent = summary();
    show(pauseDialog);
    syncHud(false);
  }

  function resume() {
    if (state.status !== "paused") {
      return;
    }
    state.status = "playing";
    acc = 0;
    closeDialogs();
    SnakeAudio.unlock();
    syncHud(false);
    pauseBtn.focus();
  }

  function retry() {
    SnakeGame.reset(state);
    SnakeRender.reset();
    SnakeInput.clear();
    state.status = "playing";
    acc = 0;
    closeDialogs();
    SnakeAudio.unlock();
    syncHud(true);
    pauseBtn.focus();
  }

  function handleEvents(events) {
    var i;
    for (i = 0; i < events.length; i += 1) {
      var ev = events[i];
      if (ev.type === "eat") {
        SnakeRender.burst(ev.x, ev.y, SnakeRender.COLORS.food);
        SnakeAudio.play(ev.combo > 1 ? "combo" : "eat");
      } else if (ev.type === "power") {
        SnakeRender.burst(ev.x, ev.y, SnakeRender.COLORS[ev.kind]);
        SnakeAudio.play("power");
        if (ev.kind === "shrink") {
          acc = 0;
        }
      } else if (ev.type === "shield") {
        SnakeRender.bump();
        SnakeRender.burst(ev.x, ev.y, SnakeRender.COLORS.shield);
        SnakeAudio.play("shield");
        SnakeInput.clear();
        acc = 0;
      } else if (ev.type === "die") {
        SnakeRender.bump();
        SnakeRender.burst(ev.x, ev.y, SnakeRender.COLORS.die);
        SnakeAudio.play("die");
        overSummary.textContent = ev.reason + "。本局 " + state.score + " 分，最高 " + state.best + " 分。";
        show(overDialog);
      }
    }
  }

  function frame(now) {
    if (!last) {
      last = now;
    }
    var dt = Math.min(50, now - last);
    last = now;
    if (state.status === "playing") {
      handleEvents(SnakeGame.advance(state, dt));
      acc += dt;
      var steps = 0;
      var step = SnakeGame.interval(state);
      while (acc >= step && steps < 4 && state.status === "playing") {
        acc -= step;
        var dir = SnakeInput.pop(state.dir);
        handleEvents(SnakeGame.tick(state, dir));
        step = SnakeGame.interval(state);
        steps += 1;
      }
      SnakeRender.update(dt, state.dir, state.status === "playing");
    } else if (state.status === "over") {
      SnakeRender.update(dt, state.dir, false);
    }

    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pixelW = Math.max(1, Math.round(rect.width * dpr));
    var pixelH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    var stepNow = SnakeGame.interval(state);
    var t = state.status === "playing" ? Math.min(1, acc / stepNow) : 1;
    SnakeRender.draw(
      ctx,
      canvas,
      rect.width,
      rect.height,
      dpr,
      state,
      t,
      state.status === "playing",
      now
    );
    syncHud(false);
    window.requestAnimationFrame(frame);
  }

  SnakeInput.attach({
    onDirection: function (dir) {
      SnakeAudio.unlock();
      if (state.status === "playing") {
        SnakeInput.push(dir, state.dir);
      }
    },
    onPause: function (event) {
      SnakeAudio.unlock();
      if (state.status === "playing") {
        pause();
      } else if (state.status === "paused") {
        resume();
      } else if (state.status === "ready" && event.target && event.target.id === "start-btn") {
        begin();
      } else if (state.status === "over" && event.target && event.target.id === "retry-btn") {
        retry();
      }
    },
    onConfirm: function () {
      SnakeAudio.unlock();
      if (state.status === "ready") {
        begin();
      } else if (state.status === "paused") {
        resume();
      } else if (state.status === "over") {
        retry();
      }
    },
  });

  document.getElementById("start-btn").addEventListener("click", begin);
  document.getElementById("resume-btn").addEventListener("click", resume);
  document.getElementById("retry-btn").addEventListener("click", retry);
  pauseBtn.addEventListener("click", pause);
  muteBtn.addEventListener("click", function () {
    muted = !muted;
    SnakeAudio.setMuted(muted);
    SnakeAudio.unlock();
    renderMute();
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch (error) {
      return;
    }
  });

  [readyDialog, pauseDialog, overDialog].forEach(function (dialog) {
    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      if (state.status === "paused") {
        resume();
      }
    });
  });

  show(readyDialog);
  window.requestAnimationFrame(frame);
})();
