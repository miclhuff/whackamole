(() => {
  "use strict";

  const numberWords = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen", "twenty"
  ];
  const cheers = ["Nice work!", "You got it!", "Great job!", "Well done!"];
  const ranges = document.querySelectorAll(".range");
  const tower = document.getElementById("tower");
  const targetLabel = document.getElementById("target");
  const count = document.getElementById("count");
  const progress = document.getElementById("progress");
  const message = document.getElementById("message");
  const listen = document.getElementById("listen");
  const rig = document.getElementById("rig");
  const yard = rig.parentElement;
  const ball = rig.firstElementChild;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const overlay = document.getElementById("overlay");
  const cardTitle = document.getElementById("card-title");
  const cardCopy = document.getElementById("card-copy");
  const start = document.getElementById("start");
  const speech = window.speechSynthesis;
  const canSpeak = Boolean(speech && window.SpeechSynthesisUtterance);
  const shardColors = ["#e0805f", "#f5ae6f", "#ffcf66", "#ffe6b2"];

  let firstNumber = 1;
  let targets = [];
  let bricks = [];
  let cleared = 0;
  let playing = false;
  let finishTimer;

  function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function speak(text) {
    if (!canSpeak) return;
    speech.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    speech.speak(utterance);
  }

  function question() {
    return `Find the number ${numberWords[targets[cleared]]}.`;
  }

  function setMessage(text, correct = false) {
    message.classList.toggle("correct", correct);
    message.textContent = text;
  }

  function updateCount() {
    count.textContent = `${cleared} / ${bricks.length} bricks`;
    progress.max = bricks.length;
    progress.value = cleared;
  }

  function showPrompt(praise = "") {
    const prompt = question();
    targetLabel.textContent = numberWords[targets[cleared]];
    listen.disabled = !canSpeak;
    const announcement = praise ? `${praise} ${prompt}` : prompt;
    setMessage(announcement, Boolean(praise));
    speak(announcement);
  }

  function buildTower() {
    const values = Array.from({ length: 10 }, (_, index) => firstNumber + index);
    targets = shuffle(values);
    bricks = shuffle(values).map((number) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "brick";
      button.textContent = number;
      button.disabled = true;
      button.addEventListener("click", () => hitBrick(number, button));
      button.addEventListener("animationend", (event) => {
        if (event.animationName === "crumble") button.classList.add("gone");
      });
      return button;
    });
    tower.replaceChildren(...bricks);
    cleared = 0;
    updateCount();
  }

  function readyTower() {
    window.clearTimeout(finishTimer);
    if (canSpeak) speech.cancel();
    playing = false;
    buildTower();
    targetLabel.textContent = "—";
    listen.disabled = true;
    overlay.hidden = false;
    cardTitle.textContent = "Ready, crew?";
    cardCopy.textContent = canSpeak
      ? "Listen for the number, then tap the matching brick."
      : "Read the number above, then tap the matching brick.";
    start.textContent = "Start demolition";
    setMessage("Choose a number range, then start.");
  }

  function startRound() {
    const usedKeyboard = start.matches(":focus-visible");
    if (cleared > 0) buildTower();
    playing = true;
    overlay.hidden = true;
    for (const button of bricks) button.disabled = false;
    showPrompt();
    if (usedKeyboard) bricks[0].focus({ preventScroll: true });
  }

  function restartAnimation(element, animation) {
    element.classList.remove(animation);
    void element.offsetWidth;
    element.classList.add(animation);
  }

  function smash(button) {
    if (reducedMotion.matches) return;
    const yardBounds = yard.getBoundingClientRect();
    const brickBounds = button.getBoundingClientRect();
    const centerX = brickBounds.left + brickBounds.width / 2 - yardBounds.left;
    const centerY = brickBounds.top + brickBounds.height / 2 - yardBounds.top;
    const x = centerX - rig.offsetLeft - rig.offsetWidth / 2;
    const y = centerY - rig.offsetTop;
    rig.style.setProperty("--strike-angle", `${Math.atan2(-x, y)}rad`);
    rig.style.setProperty("--strike-length", `${Math.max(0, Math.hypot(x, y) - ball.offsetHeight / 2)}px`);
    restartAnimation(rig, "swing");

    const burst = document.createElement("div");
    burst.className = "burst";
    burst.setAttribute("aria-hidden", "true");
    burst.style.left = `${centerX}px`;
    burst.style.top = `${centerY}px`;
    yard.append(burst);
    const scatter = Array.from({ length: 9 }, (_, index) => {
      const shard = document.createElement("span");
      shard.style.setProperty("--shard", shardColors[index % shardColors.length]);
      burst.append(shard);
      const angle = (index + Math.random() * 0.65) * 2 * Math.PI / 9;
      const distance = 32 + Math.random() * 34;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      return shard.animate([
        { transform: "translate(-50%, -50%) scale(.5)", opacity: 0 },
        { transform: `translate(${dx * .55}px, ${dy * .65}px) rotate(80deg)`, opacity: 1, offset: 0.28 },
        { transform: `translate(${dx}px, ${dy + 18}px) rotate(200deg) scale(.5)`, opacity: 0 }
      ], { duration: 290, delay: 180, easing: "ease-out", fill: "backwards" }).finished;
    });
    Promise.allSettled(scatter).then(() => burst.remove());
  }

  function finishRound() {
    cardTitle.textContent = "Tower down!";
    cardCopy.textContent = `You found all ${bricks.length} numbers from ${firstNumber} to ${firstNumber + 9}.`;
    start.textContent = "Play again";
    overlay.hidden = false;
    start.focus({ preventScroll: true });
  }

  function hitBrick(number, button) {
    if (!playing || button.disabled) return;
    const target = targets[cleared];
    if (number !== target) {
      restartAnimation(button, "missed");
      setMessage(`Try again. Find ${numberWords[target]}.`);
      return;
    }

    const hadFocus = document.activeElement === button;
    const usedKeyboard = button.matches(":focus-visible");
    button.disabled = true;
    smash(button);
    button.classList.add("cleared");
    cleared++;
    updateCount();

    if (cleared === bricks.length) {
      playing = false;
      listen.disabled = true;
      targetLabel.textContent = "—";
      const celebration = "You did it! Tower down!";
      setMessage(celebration, true);
      speak(celebration);
      finishTimer = window.setTimeout(finishRound, reducedMotion.matches ? 0 : 470);
      return;
    }

    if (hadFocus && usedKeyboard) {
      const available = bricks.filter((brick) => !brick.disabled);
      const following = available.find((brick) =>
        button.compareDocumentPosition(brick) & Node.DOCUMENT_POSITION_FOLLOWING
      );
      (following || available[0]).focus({ preventScroll: true });
    }

    showPrompt(cheers[(cleared - 1) % cheers.length]);
  }

  for (const range of ranges) {
    range.addEventListener("click", () => {
      const selected = Number(range.dataset.first);
      if (selected === firstNumber) return;
      firstNumber = selected;
      for (const option of ranges) option.setAttribute("aria-pressed", String(option === range));
      readyTower();
    });
  }

  if (!canSpeak) listen.hidden = true;
  listen.addEventListener("click", () => {
    if (playing) speak(question());
  });
  start.addEventListener("click", startRound);
  readyTower();
})();
