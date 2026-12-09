(() => {
  "use strict";

  const limits = [5, 10, 20];
  const problemsPerRound = 6;
  const instructionPause = 2000;
  const celebrationTime = 2500;
  const cheers = ["You got it!", "Great counting!", "Nice work!", "You figured it out!", "Well done!", "You did it!"];
  const colors = [
    ["#ffd48d", "#ffad4a", "#d77527"],
    ["#ffb7cd", "#fa80aa", "#d95382"],
    ["#a9eecf", "#65d2ae", "#329f7c"],
    ["#c3bbff", "#a293ed", "#7463cb"],
    ["#98e0ff", "#61c4f0", "#2e91c0"],
    ["#fff297", "#f9d855", "#c2911f"]
  ];

  const intro = document.getElementById("intro");
  const start = document.getElementById("start");
  const game = document.getElementById("game");
  const equation = document.getElementById("equation");
  const instruction = document.getElementById("instruction");
  const readAloud = document.getElementById("read-aloud");
  const voiceControls = document.getElementById("voice-controls");
  const voiceToggle = document.getElementById("voice-toggle");
  const progress = document.getElementById("progress");
  const dots = document.getElementById("dots");
  const balloons = document.getElementById("balloons");
  const undo = document.getElementById("reset");
  const answers = document.getElementById("answers");
  const feedback = document.getElementById("feedback");
  const celebration = document.getElementById("celebration");
  const finishedTitle = document.getElementById("finished-title");
  const finishedText = document.getElementById("finished-text");
  const again = document.getElementById("again");
  const harder = document.getElementById("harder");
  const levelButtons = [...document.querySelectorAll(".level")];
  const speech = typeof window.SpeechSynthesisUtterance === "function" ? window.speechSynthesis : null;

  let level;
  let problems;
  let problemIndex;
  let popped;
  let solved;
  let voiceEnabled = Boolean(speech);
  let speaking;
  let instructionTimer;
  let advanceTimer;

  function stopNarration() {
    clearTimeout(instructionTimer);
    if (speaking) {
      speaking = null;
      speech.cancel();
    }
  }

  function say(text, onEnd) {
    if (!voiceEnabled) return;
    const message = new window.SpeechSynthesisUtterance(text);
    message.lang = document.documentElement.lang;
    message.rate = 0.88;
    message.onend = () => {
      if (speaking !== message) return;
      speaking = null;
      onEnd?.();
    };
    message.onerror = () => {
      if (speaking === message) speaking = null;
    };
    speaking = message;
    speech.speak(message);
  }

  function narrateProblem() {
    stopNarration();
    const { total, remove } = problems[problemIndex];
    say(`What is ${total} minus ${remove}?`, () => {
      instructionTimer = setTimeout(() => say(instruction.textContent), instructionPause);
    });
  }

  function shuffled(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function makeRound() {
    const firstTotal = level === 0 ? 2 : limits[level - 1] + 1;
    const regular = [];
    const popNone = [];
    const popAll = [];
    for (let total = firstTotal; total <= limits[level]; total++) {
      popNone.push({ total, remove: 0 });
      popAll.push({ total, remove: total });
      for (let remove = 1; remove < total; remove++) {
        regular.push({ total, remove });
      }
    }

    const [first, ...rest] = shuffled(regular).slice(0, problemsPerRound - 2);
    return [first, ...shuffled([...rest, shuffled(popNone)[0], shuffled(popAll)[0]])];
  }

  function answerOptions(total, result) {
    const options = [result];
    for (let distance = 1; options.length < 4; distance++) {
      for (const value of shuffled([result - distance, result + distance])) {
        if (value >= 0 && value <= limits[level]) {
          options.push(value);
          if (options.length === 4) break;
        }
      }
    }
    // Keep the total as a choice for children who count the starting group.
    if (!options.includes(total)) options[options.length - 1] = total;
    return shuffled(options);
  }

  function renderProblem() {
    const { total, remove } = problems[problemIndex];
    popped = [];
    solved = false;
    feedback.textContent = "";
    game.classList.remove("solved");
    progress.textContent = `Problem ${problemIndex + 1} of ${problemsPerRound}`;
    renderDots();
    renderEquation(total, remove, "?");

    balloons.style.setProperty("--columns", Math.min(total, total > 10 ? 10 : 5));
    balloons.style.setProperty("--compact-columns", Math.min(total, 5));
    const firstColor = Math.floor(Math.random() * colors.length);
    balloons.replaceChildren(...Array.from({ length: total }, (_, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "balloon";
      button.setAttribute("aria-label", `Pop balloon ${index + 1}`);
      const [light, color, dark] = colors[(firstColor + index) % colors.length];
      button.style.setProperty("--light", light);
      button.style.setProperty("--color", color);
      button.style.setProperty("--dark", dark);
      const body = document.createElement("span");
      body.className = "balloon-body";
      button.append(body);
      button.addEventListener("click", () => popBalloon(button));
      return button;
    }));

    const result = total - remove;
    answers.replaceChildren(...answerOptions(total, result).map(value => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer";
      button.textContent = value;
      button.addEventListener("click", () => checkAnswer(button, value));
      return button;
    }));
    updateControls();
    equation.focus();
    narrateProblem();
  }

  function renderEquation(total, remove, result) {
    const answer = document.createElement("span");
    answer.textContent = result;
    equation.replaceChildren(`${total} − ${remove} = `, answer);
    equation.setAttribute("aria-label", `${total} minus ${remove} equals ${result === "?" ? "what?" : result}`);
  }

  function renderDots() {
    dots.replaceChildren(...Array.from({ length: problemsPerRound }, (_, index) => {
      const dot = document.createElement("span");
      dot.className = "dot";
      if (index < problemIndex || (index === problemIndex && solved)) dot.classList.add("done");
      else if (index === problemIndex) dot.classList.add("current");
      return dot;
    }));
  }

  function updateControls() {
    const { remove } = problems[problemIndex];
    const toPop = remove - popped.length;
    const canPop = !solved && toPop > 0;
    for (const balloon of balloons.children) {
      balloon.disabled = !canPop || balloon.classList.contains("popped");
    }
    for (const answer of answers.children) answer.disabled = solved || toPop > 0;
    undo.disabled = solved || popped.length === 0;
    readAloud.disabled = solved || !voiceEnabled;

    if (!solved) {
      const prompt = toPop === 1 ? "balloon" : "balloons";
      const more = popped.length ? " more" : "";
      instruction.textContent = canPop
        ? `Pop ${toPop}${more} ${prompt}.`
        : "How many balloons are left?";
    }
  }

  function popBalloon(button) {
    const moveFocus = document.activeElement === button;
    button.classList.add("popped");
    popped.push(button);
    updateControls();
    if (moveFocus) {
      const available = balloons.querySelector(".balloon:not(:disabled)") || answers.firstElementChild;
      available.focus();
    }
  }

  function checkAnswer(button, value) {
    const { total, remove } = problems[problemIndex];
    const result = total - remove;
    for (const answer of answers.children) answer.classList.remove("incorrect");
    if (value !== result) {
      button.classList.add("incorrect");
      feedback.textContent = "Keep going! Count the balloons you can still see.";
      return;
    }

    solved = true;
    stopNarration();
    const cheer = cheers[problemIndex];
    game.classList.add("solved");
    button.classList.add("correct");
    renderEquation(total, remove, result);
    instruction.textContent = `⭐ ${cheer}`;
    feedback.textContent = `${result} ${result === 1 ? "balloon" : "balloons"} left.`;
    renderDots();
    updateControls();
    say(cheer);
    advanceTimer = setTimeout(advanceProblem, celebrationTime);
  }

  function startRound(newLevel) {
    clearTimeout(advanceTimer);
    level = newLevel;
    problems = makeRound();
    problemIndex = 0;
    for (const [index, button] of levelButtons.entries()) {
      button.setAttribute("aria-pressed", index === level);
    }
    intro.hidden = true;
    celebration.hidden = true;
    game.hidden = false;
    renderProblem();
  }

  undo.addEventListener("click", () => {
    const balloon = popped.pop();
    balloon.classList.remove("popped");
    feedback.textContent = "";
    for (const answer of answers.children) answer.classList.remove("incorrect");
    updateControls();
    balloon.focus();
  });

  function advanceProblem() {
    problemIndex++;
    if (problemIndex < problemsPerRound) {
      renderProblem();
      return;
    }

    stopNarration();
    game.hidden = true;
    celebration.hidden = false;
    finishedText.textContent = `You solved ${problemsPerRound} problems with numbers up to ${limits[level]}.`;
    harder.hidden = level + 1 === limits.length;
    if (!harder.hidden) harder.textContent = `Try up to ${limits[level + 1]}`;
    finishedTitle.focus();
  }

  start.addEventListener("click", () => startRound(0));
  for (const button of levelButtons) {
    button.addEventListener("click", () => {
      const selected = Number(button.dataset.level);
      if (!intro.hidden || selected !== level) startRound(selected);
    });
  }
  again.addEventListener("click", () => startRound(level));
  harder.addEventListener("click", () => startRound(level + 1));

  if (speech) {
    voiceControls.hidden = false;
    readAloud.addEventListener("click", narrateProblem);
    voiceToggle.addEventListener("click", () => {
      voiceEnabled = !voiceEnabled;
      voiceToggle.setAttribute("aria-pressed", voiceEnabled);
      voiceToggle.textContent = voiceEnabled ? "Voice on" : "Voice off";
      updateControls();
      if (!voiceEnabled) stopNarration();
      else if (!solved) narrateProblem();
    });
    window.addEventListener("pagehide", stopNarration);
  }
})();
