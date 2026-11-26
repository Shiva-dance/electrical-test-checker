var SnakeAudio = (function () {
  "use strict";

  var ctx = null;
  var muted = false;

  function ensure() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!ctx) {
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    return ctx;
  }

  function unlock() {
    ensure();
  }

  function setMuted(next) {
    muted = Boolean(next);
  }

  function tone(options) {
    if (muted) {
      return;
    }
    var audio = ensure();
    if (!audio) {
      return;
    }
    var now = audio.currentTime;
    var osc = audio.createOscillator();
    var gain = audio.createGain();
    osc.type = options.type;
    osc.frequency.setValueAtTime(options.from, now);
    if (options.to) {
      osc.frequency.exponentialRampToValueAtTime(options.to, now + options.dur);
    }
    gain.gain.setValueAtTime(options.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + options.dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + options.dur + 0.02);
  }

  function play(name) {
    if (name === "eat") {
      tone({ type: "sine", from: 520, dur: 0.09, gain: 0.08 });
    } else if (name === "combo") {
      tone({ type: "sine", from: 660, to: 880, dur: 0.12, gain: 0.08 });
    } else if (name === "power") {
      tone({ type: "triangle", from: 340, to: 520, dur: 0.16, gain: 0.07 });
    } else if (name === "shield") {
      tone({ type: "square", from: 180, to: 90, dur: 0.14, gain: 0.04 });
    } else if (name === "die") {
      tone({ type: "sawtooth", from: 220, to: 55, dur: 0.28, gain: 0.05 });
    }
  }

  return {
    unlock: unlock,
    setMuted: setMuted,
    play: play,
  };
})();
