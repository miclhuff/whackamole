// ======================================================
//  SETTINGS - change these to change the game!
// ======================================================
var SETTINGS = {
  ranges: [20, 50, 100],      // number choices on the start screen: 1-20, 1-50, 1-100
  sizes: [3, 4, 5],           // card size choices: 3x3, 4x4, 5x5 (5x5 has a FREE middle square)
  range: 20,                  // starting choices
  size: 4,
  callerEmoji: "🦉",
  showAfterWrong: 2,          // wrong taps before the number is shown, even in "listen" mode
  glowAfterWrong: 3,          // wrong taps before the right square glows
  chipColors: ["#ff5d8f", "#6c5ce7", "#00a8e8", "#28b463", "#ff8c1a"],
  soundOn: true
};
// ======================================================

(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  var cardEl = $("card"), callText = $("call-text"), sayBtn = $("say"), face = $("caller-face");
  var overlay = $("overlay"), titleEl = $("overlay-title"), textEl = $("overlay-text");
  var startBtn = $("start"), muteBtn = $("mute"), banner = $("banner"), winsEl = $("wins");

  var HELPS = [
    { id: "show", label: "👀 See it" },
    { id: "listen", label: "👂 Just listen" }
  ];

  face.textContent = SETTINGS.callerEmoji;

  // ---------- small helpers ----------
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------- saved choices + wins ----------
  var choice = { range: SETTINGS.range, size: SETTINGS.size, help: "show" };
  var wins = 0;
  try {
    var saved = JSON.parse(localStorage.getItem("bingo-choice") || "{}");
    if (SETTINGS.ranges.indexOf(saved.range) >= 0) { choice.range = saved.range; }
    if (SETTINGS.sizes.indexOf(saved.size) >= 0) { choice.size = saved.size; }
    if (saved.help === "show" || saved.help === "listen") { choice.help = saved.help; }
    wins = parseInt(localStorage.getItem("bingo-wins") || "0", 10) || 0;
  } catch (e) {}
  function save() {
    try {
      localStorage.setItem("bingo-choice", JSON.stringify(choice));
      localStorage.setItem("bingo-wins", String(wins));
    } catch (e) {}
  }
  winsEl.textContent = wins;

  // A card needs enough numbers to fill it (5x5 has a FREE square).
  function cellsNeeded(size) { return size * size - (size % 2 === 1 && size >= 5 ? 1 : 0); }
  function fits(size, range) { return cellsNeeded(size) <= range; }

  // ---------- sound (made with code, no sound files) ----------
  var audioCtx = null;
  function unlockAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { audioCtx = new AC(); }
    }
    if (audioCtx && audioCtx.state === "suspended") { audioCtx.resume(); }
  }
  function beep(freq, length, type, delay) {
    if (!SETTINGS.soundOn || !audioCtx) { return; }
    var t = audioCtx.currentTime + (delay || 0);
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + length);
  }
  var sounds = {
    right: function () { beep(660, 0.1); beep(990, 0.18, "square", 0.1); },
    wrong: function () { beep(220, 0.25, "triangle"); },
    win:   function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { beep(f, 0.22, "square", i * 0.13); }); }
  };
  muteBtn.addEventListener("click", function () {
    SETTINGS.soundOn = !SETTINGS.soundOn;
    muteBtn.textContent = SETTINGS.soundOn ? "🔔" : "🔕";
  });

  // ---------- talking (the iPad's built-in voice) ----------
  function say(text) {
    face.classList.remove("talk"); void face.offsetWidth; face.classList.add("talk");
    if (!("speechSynthesis" in window)) { return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.85;
    speechSynthesis.speak(u);
  }

  // ---------- the card ----------
  var cells = [];        // { el, num (null for FREE), marked }
  var current = null, wrongs = 0, calls = 0, playing = false, chipIndex = 0;

  function buildCard() {
    var size = choice.size;
    cardEl.style.setProperty("--n", size);
    cardEl.innerHTML = "";
    var all = [];
    for (var i = 1; i <= choice.range; i++) { all.push(i); }
    var nums = shuffle(all).slice(0, cellsNeeded(size));
    var freeAt = cellsNeeded(size) < size * size ? Math.floor(size * size / 2) : -1;
    cells = [];
    for (var k = 0; k < size * size; k++) {
      var btn = document.createElement("button");
      btn.className = "cell";
      var cell = { el: btn, num: null, marked: false };
      if (k === freeAt) {
        btn.classList.add("free", "marked");
        btn.textContent = "⭐";
        btn.setAttribute("aria-label", "Free space");
        cell.marked = true;
      } else {
        cell.num = nums.pop();
        btn.textContent = cell.num;
      }
      btn.addEventListener("click", tap.bind(null, cell));
      cardEl.appendChild(btn);
      cells.push(cell);
    }
  }

  // Every straight line: rows, columns, both diagonals.
  function lines() {
    var n = choice.size, out = [], r, c, d1 = [], d2 = [];
    for (r = 0; r < n; r++) {
      var row = [], col = [];
      for (c = 0; c < n; c++) { row.push(r * n + c); col.push(c * n + r); }
      out.push(row, col);
      d1.push(r * n + r); d2.push(r * n + (n - 1 - r));
    }
    out.push(d1, d2);
    return out;
  }
  function bingoLine() {
    var all = lines();
    for (var i = 0; i < all.length; i++) {
      if (all[i].every(function (k) { return cells[k].marked; })) { return all[i]; }
    }
    return null;
  }

  // ---------- calling numbers ----------
  function showCall() {
    var visible = choice.help === "show" || wrongs >= SETTINGS.showAfterWrong;
    callText.className = "";
    callText.textContent = visible ? current : "?";
  }

  function nextCall() {
    // Always call a number that is on the card, so every call can be found.
    var left = cells.filter(function (c) { return !c.marked; });
    current = pick(left).num;
    wrongs = 0;
    calls++;
    showCall();
    sayBtn.hidden = false;
    say("Find " + current);
  }
  sayBtn.addEventListener("click", function () { if (current !== null) { say(String(current)); } });

  function tap(cell) {
    if (!playing || current === null || cell.marked) { return; }
    if (cell.num === current) {
      cell.marked = true;
      cell.el.classList.remove("hint");
      cell.el.style.setProperty("--chip", SETTINGS.chipColors[chipIndex++ % SETTINGS.chipColors.length]);
      cell.el.classList.add("marked");
      sounds.right();
      current = null;
      var line = bingoLine();
      if (line) { win(line); }
      else { setTimeout(nextCall, 900); }
    } else {
      wrongs++;
      sounds.wrong();
      cell.el.classList.remove("wrong"); void cell.el.offsetWidth; cell.el.classList.add("wrong");
      showCall();
      if (wrongs >= SETTINGS.glowAfterWrong) {
        cells.forEach(function (c) { if (c.num === current) { c.el.classList.add("hint"); } });
      }
      setTimeout(function () { if (current !== null) { say(String(current)); } }, 300);
    }
  }

  // ---------- start + finish ----------
  function startGame() {
    unlockAudio();
    save();
    overlay.classList.add("hidden");
    banner.classList.remove("show");
    buildCard();
    calls = 0; chipIndex = 0; current = null; playing = true;
    callText.className = "small"; callText.textContent = "Get ready!";
    sayBtn.hidden = true;
    say("Let's play bingo!"); // also wakes up the iPad's voice, which needs a tap first
    setTimeout(nextCall, 1800);
  }

  function win(line) {
    playing = false;
    wins++; save(); winsEl.textContent = wins;
    line.forEach(function (k, i) {
      setTimeout(function () { cells[k].el.classList.add("win"); }, i * 120);
    });
    sayBtn.hidden = true;
    callText.className = ""; callText.textContent = "BINGO!";
    sounds.win();
    setTimeout(function () { say("Bingo! You did it!"); }, 300);
    banner.classList.add("show");
    confetti();
    setTimeout(function () {
      banner.classList.remove("show");
      titleEl.textContent = "🎉 BINGO!";
      textEl.textContent = "You found " + calls + " numbers!";
      startBtn.textContent = "Play again!";
      overlay.classList.remove("hidden");
    }, 3200);
  }

  function confetti() {
    for (var i = 0; i < 40; i++) {
      var s = document.createElement("span");
      s.className = "confetti";
      s.textContent = pick(["🎉", "⭐", "🌟", "🎊", "🎈"]);
      s.style.left = Math.random() * 100 + "vw";
      s.style.animationDuration = (1.5 + Math.random() * 1.5) + "s";
      s.style.animationDelay = Math.random() * 0.6 + "s";
      document.body.appendChild(s);
      setTimeout(s.remove.bind(s), 4000);
    }
  }

  // ---------- start screen ----------
  var rangeBox = $("ranges"), sizeBox = $("sizes"), helpBox = $("helps");

  function renderPicks() {
    if (!fits(choice.size, choice.range)) { // e.g. 5x5 needs more than 1-20
      choice.size = SETTINGS.sizes.filter(function (s) { return fits(s, choice.range); }).pop();
    }
    fill(rangeBox, SETTINGS.ranges, function (r) { return "1–" + r; },
      function (r) { return r === choice.range; }, function () { return false; },
      function (r) { choice.range = r; });
    fill(sizeBox, SETTINGS.sizes, function (s) { return s + " × " + s; },
      function (s) { return s === choice.size; }, function (s) { return !fits(s, choice.range); },
      function (s) { choice.size = s; });
    fill(helpBox, HELPS, function (h) { return h.label; },
      function (h) { return h.id === choice.help; }, function () { return false; },
      function (h) { choice.help = h.id; });
  }
  function fill(box, items, label, isSelected, isDisabled, onPick) {
    box.innerHTML = "";
    items.forEach(function (item) {
      var b = document.createElement("button");
      b.className = "pick" + (isSelected(item) ? " selected" : "");
      b.textContent = label(item);
      b.disabled = isDisabled(item);
      b.addEventListener("click", function () { onPick(item); renderPicks(); });
      box.appendChild(b);
    });
  }
  renderPicks();

  buildCard(); // show a card behind the start screen
  sayBtn.hidden = true;
  startBtn.addEventListener("click", startGame);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && "speechSynthesis" in window) { speechSynthesis.cancel(); }
  });
})();
