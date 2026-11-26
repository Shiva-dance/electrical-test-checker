var SnakeInput = (function () {
  "use strict";

  var queue = [];
  var handlers = null;

  function same(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function opposite(a, b) {
    return a.x === -b.x && a.y === -b.y;
  }

  function push(dir, current) {
    var last = queue.length ? queue[queue.length - 1] : current;
    if (same(dir, last) || opposite(dir, last)) {
      return;
    }
    if (queue.length >= 2) {
      return;
    }
    queue.push(dir);
  }

  function pop(current) {
    while (queue.length) {
      var next = queue.shift();
      if (opposite(next, current) || same(next, current)) {
        continue;
      }
      return next;
    }
    return current;
  }

  function clear() {
    queue.length = 0;
  }

  function directionFromKey(key) {
    var name = key.toLowerCase();
    if (name === "arrowup" || name === "w") {
      return { x: 0, y: -1 };
    }
    if (name === "arrowdown" || name === "s") {
      return { x: 0, y: 1 };
    }
    if (name === "arrowleft" || name === "a") {
      return { x: -1, y: 0 };
    }
    if (name === "arrowright" || name === "d") {
      return { x: 1, y: 0 };
    }
    return null;
  }

  function onKeyDown(event) {
    if (!handlers) {
      return;
    }
    var key = event.key;
    var dir = directionFromKey(key);
    if (dir) {
      event.preventDefault();
      handlers.onDirection(dir);
      return;
    }
    if (key === " " || key === "Spacebar") {
      if (event.target && event.target.id === "mute-btn") {
        return;
      }
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      handlers.onPause(event);
      return;
    }
    if (key === "Enter") {
      if (event.target && event.target.id === "mute-btn") {
        return;
      }
      if (event.repeat) {
        return;
      }
      event.preventDefault();
      handlers.onConfirm();
    }
  }

  function attach(nextHandlers) {
    handlers = nextHandlers;
    document.addEventListener("keydown", onKeyDown);
  }

  return {
    push: push,
    pop: pop,
    clear: clear,
    attach: attach,
  };
})();
