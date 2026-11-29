(() => {
  "use strict";

  const REWARD = 5;
  const SAVE_KEY = "dumplingmaker.progress.v1";
  const catalog = SQUISHY_CATALOG;
  const PAGE_SIZE = 12;

  // Common early sight words. Homophones are excluded from the same answer set.
  const sightWords = [
    "a", "and", "away", "big", "blue", "can", "come", "down", "find", "for", "four", "go",
    "help", "here", "I", "in", "is", "it", "jump", "little", "look", "make", "me", "my",
    "not", "one", "play", "red", "run", "said", "see", "the", "three", "to", "too", "two",
    "up", "we", "where", "you", "all", "am", "are", "at", "be", "did", "do", "get",
    "good", "have", "he", "like", "no", "now", "on", "out", "she", "that", "they", "this",
    "want", "was", "went", "what", "will", "with", "yes"
  ];
  const homophones = [["to", "too", "two"], ["for", "four"]];
  const get = id => document.getElementById(id);
  const defaults = { shape: "dumpling", color: "strawberry", finish: "smooth", charm: "plain" };
  const allItems = Object.values(catalog).flat();

  let progress = loadProgress();
  let category = "shape";
  let page = 0;
  let view = "shop";
  let activeSpeech;
  let musicEnabled;
  let press;
  let keyboardRelease;
  let question;
  let answered = false;
  let wordDeck = [];
  let previousWord;
  let mathTurn = 0;
  let pendingPurchase;

  function loadProgress() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch {
      // Play with in-memory progress if browser storage is unavailable.
    }
    const coins = Number.isSafeInteger(saved?.coins) && saved.coins >= 0 ? saved.coins : 0;
    const owned = allItems.filter(item => item.price && Array.isArray(saved?.owned)
      && saved.owned.includes(item.id)).map(item => item.id);
    const equipped = { ...defaults };
    for (const group of Object.keys(catalog)) {
      const item = catalog[group].find(entry => entry.id === saved?.equipped?.[group]);
      if (item && (!item.price || owned.includes(item.id))) equipped[group] = item.id;
    }
    return { coins, owned, equipped };
  }

  function saveProgress() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    } catch {
      // Current-session play can continue without storage.
    }
  }

  function owns(item) {
    return !item.price || progress.owned.includes(item.id);
  }

  function equippedItem(group) {
    return catalog[group].find(item => item.id === progress.equipped[group]);
  }

  function renderLook(animate = false) {
    const shape = equippedItem("shape");
    const color = equippedItem("color");
    const finish = equippedItem("finish");
    const charm = equippedItem("charm");
    const figure = get("figurine");
    drawSquishy(get("squishy-canvas"), shape, color, finish);
    figure.dataset.material = finish.material;
    figure.style.setProperty("--recovery", `${finish.recovery}ms`);
    get("charm").textContent = charm.id === "plain" ? "" : charm.icon;
    get("look").textContent = [shape.name, color.name, finish.name, charm.id === "plain" ? "" : charm.name]
      .filter(Boolean).join(" · ");
    if (animate) {
      figure.classList.remove("pop");
      void figure.offsetWidth;
      figure.classList.add("pop");
    }
  }

  function renderBalance() {
    const { coins } = progress;
    get("balance").textContent = `${coins} ${coins === 1 ? "coin" : "coins"}`;
  }

  function renderShop() {
    const entries = catalog[category];
    const pageCount = Math.ceil(entries.length / PAGE_SIZE);
    const buttons = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(item => {
      const equipped = item.id === progress.equipped[category];
      const button = document.createElement("button");
      button.className = equipped ? "item equipped" : "item";
      button.type = "button";
      button.dataset.item = item.id;
      button.setAttribute("aria-pressed", equipped);
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.setAttribute("aria-hidden", "true");
      swatch.style.setProperty("--sample", item.sample || "#fff0f5");
      if (item.outline) {
        const thumbnail = document.createElement("canvas");
        thumbnail.width = 80;
        thumbnail.height = 64;
        drawSquishy(thumbnail, item, equippedItem("color"));
        swatch.append(thumbnail);
      }
      if (item.colors) {
        const [color, shine, shade] = item.colors;
        swatch.style.backgroundImage = `linear-gradient(145deg, ${shine}, ${color}, ${shade})`;
      }
      if (category === "finish") swatch.dataset.finish = item.id;
      if (item.icon) swatch.textContent = item.icon;
      const name = document.createElement("span");
      name.className = "item-name";
      name.textContent = item.name;
      const price = document.createElement("span");
      price.className = "item-price";
      price.textContent = equipped ? "Using ✓" : owns(item) ? (item.price ? "Owned" : "Free") : `${item.price} coins`;
      button.append(swatch, name, price);
      return button;
    });
    get("items").replaceChildren(...buttons);
    get("shop-pages").hidden = pageCount < 2;
    get("previous-page").disabled = page === 0;
    get("next-page").disabled = page + 1 === pageCount;
    get("page-label").textContent = `${page + 1} of ${pageCount}`;
  }

  function useItem(item, confirmed = false) {
    const purchased = !owns(item);
    const notice = get("shop-notice");
    if (purchased && progress.coins < item.price) {
      const missing = item.price - progress.coins;
      notice.textContent = `Earn ${missing} more ${missing === 1 ? "coin" : "coins"} for ${item.name}.`;
      return;
    }
    if (item.id === progress.equipped[category]) return;
    if (purchased && !confirmed) {
      if (pendingPurchase) return;
      pendingPurchase = item;
      get("purchase-message").textContent = `Are you sure you want to buy ${item.name} for ${item.price} coins?`;
      get("purchase-dialog").showModal();
      hearPurchase();
      return;
    }
    if (purchased) {
      progress.coins -= item.price;
      progress.owned.push(item.id);
    }
    progress.equipped[category] = item.id;
    saveProgress();
    renderBalance();
    renderLook(true);
    renderShop();
    get("items").querySelector(`[data-item="${item.id}"]`).focus({ preventScroll: true });
    notice.textContent = purchased ? `You bought ${item.name}!`
      : item.id === "plain" ? "Charm removed." : `${item.name} is on your squishy!`;
  }

  function hearPurchase() {
    if (!pendingPurchase) return;
    const speech = makeSpeech(get("purchase-message").textContent);
    if (!speech) return;
    playSpeech(speech);
  }

  function finishPurchase(confirmed) {
    const item = pendingPurchase;
    if (!item) return;
    pendingPurchase = undefined;
    cancelSpeech();
    get("purchase-dialog").close();
    get("items").querySelector(`[data-item="${item.id}"]`)?.focus({ preventScroll: true });
    if (confirmed) useItem(item, true);
  }

  function shuffle(items) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  }

  function wordQuestion() {
    if (!wordDeck.length) {
      wordDeck = shuffle(sightWords);
      if (wordDeck.at(-1) === previousWord) wordDeck.unshift(wordDeck.pop());
    }
    const word = wordDeck.pop();
    previousWord = word;
    const sameSound = homophones.find(group => group.includes(word)) || [word];
    const distractors = shuffle(sightWords.filter(option => !sameSound.includes(option))).slice(0, 2);
    return { type: "word", answer: word, options: shuffle([word, ...distractors]) };
  }

  function randomInteger(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function mathQuestion() {
    const type = ["add", "subtract", "count"][mathTurn++ % 3];
    const first = randomInteger(1, type === "add" ? 9 : 10);
    const second = type === "add" ? randomInteger(1, 10 - first)
      : type === "subtract" ? randomInteger(1, first) : 0;
    const answer = type === "subtract" ? first - second : first + second;
    const nearby = Array.from({ length: 11 }, (_, number) => number)
      .filter(number => number !== answer && Math.abs(number - answer) <= 3);
    const options = shuffle([answer, ...shuffle(nearby).slice(0, 2)]);
    return { type, first, second, answer, options };
  }

  function cancelSpeech() {
    activeSpeech = undefined;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    squishyAudio.duck(false);
  }

  function playSpeech(speech) {
    cancelSpeech();
    activeSpeech = speech;
    squishyAudio.duck(true);
    const finish = () => {
      if (activeSpeech !== speech) return;
      activeSpeech = undefined;
      squishyAudio.duck(false);
    };
    speech.addEventListener("end", finish);
    speech.addEventListener("error", finish);
    window.speechSynthesis.speak(speech);
  }

  function makeSpeech(text) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return null;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 0.82;
    return speech;
  }

  function audioUnavailable() {
    if (question.type !== "word") {
      get("practice-notice").textContent = "Audio didn’t play. You can use the dots to solve it.";
      return;
    }
    get("practice-notice").textContent = "Audio didn’t play. Try listening again or skip this question.";
    get("next").textContent = "Skip question →";
    get("next").hidden = false;
  }

  function hearQuestion() {
    if (answered) return;
    const current = question;
    const { type, first, second, answer } = current;
    const text = type === "word" ? answer : type === "count" ? "How many dots?"
      : `What is ${first} ${type === "add" ? "plus" : "minus"} ${second}?`;
    const speech = makeSpeech(text);
    if (!speech) {
      audioUnavailable();
      return;
    }
    speech.onstart = () => {
      if (view === "practice" && question === current && type === "word" && !answered && !get("next").hidden) {
        get("next").hidden = true;
        get("practice-notice").textContent = `${REWARD} coins for a right answer.`;
      }
    };
    speech.onerror = event => {
      if (view === "practice" && question === current
        && !answered && event.error !== "interrupted" && event.error !== "canceled") audioUnavailable();
    };
    playSpeech(speech);
  }

  function startQuestion() {
    answered = false;
    const isWord = question?.type !== "word";
    question = isWord ? wordQuestion() : mathQuestion();
    const countQuestion = question.type === "count";
    get("question-label").textContent = isWord ? "Tap the matching word." :
      countQuestion ? "How many dots?" : "What’s the answer?";
    get("answers").setAttribute("aria-labelledby",
      isWord || countQuestion ? "question-label" : "question-label expression");
    get("listen").disabled = false;
    get("expression").hidden = true;
    get("dots").replaceChildren();

    if (!isWord) {
      const { first, second, type } = question;
      if (type !== "count") {
        get("expression").textContent = `${first} ${type === "add" ? "+" : "−"} ${second} = ?`;
        get("expression").hidden = false;
      }
      const total = type === "add" ? first + second : first;
      const dots = Array.from({ length: total }, (_, index) => {
        const dot = document.createElement("span");
        dot.className = "dot";
        if (type === "add" && index >= first) dot.classList.add("extra");
        if (type === "subtract" && index >= first - second) dot.classList.add("removed");
        return dot;
      });
      get("dots").replaceChildren(...dots);
    }

    const buttons = question.options.map(option => {
      const button = document.createElement("button");
      button.className = "answer soft";
      button.type = "button";
      button.textContent = option;
      button.addEventListener("click", () => checkAnswer(button, option));
      return button;
    });
    get("answers").replaceChildren(...buttons);
    get("next").hidden = true;
    get("practice-notice").textContent = `${REWARD} coins for a right answer.`;
  }

  function checkAnswer(button, option) {
    if (answered || button.disabled) return;
    const notice = get("practice-notice");
    if (option !== question.answer) {
      button.classList.add("wrong");
      button.disabled = true;
      notice.textContent = "Try another one. You can do it!";
      get("answers").querySelector("button:not(:disabled)").focus({ preventScroll: true });
      return;
    }
    answered = true;
    get("listen").disabled = true;
    progress.coins += REWARD;
    saveProgress();
    renderBalance();
    button.classList.add("right");
    for (const answer of get("answers").children) answer.disabled = true;
    notice.textContent = `You got it! +${REWARD} coins`;
    get("next").textContent = "Next question →";
    get("next").hidden = false;
    get("next").focus({ preventScroll: true });
  }

  get("categories").addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button || category === button.dataset.category) return;
    category = button.dataset.category;
    page = 0;
    for (const tab of get("categories").children) {
      tab.setAttribute("aria-pressed", tab === button);
    }
    get("shop-notice").textContent = "Tap a decoration to use it or buy it.";
    renderShop();
  });

  get("items").addEventListener("click", event => {
    const button = event.target.closest("[data-item]");
    if (button) useItem(catalog[category].find(item => item.id === button.dataset.item));
  });

  get("purchase-listen").addEventListener("click", hearPurchase);
  get("purchase-cancel").addEventListener("click", () => finishPurchase(false));
  get("purchase-buy").addEventListener("click", () => finishPurchase(true));
  get("purchase-dialog").addEventListener("cancel", event => {
    event.preventDefault();
    finishPurchase(false);
  });

  function goToPage(offset) {
    page += offset;
    renderShop();
    const control = get(offset > 0 ? "next-page" : "previous-page");
    if (control.disabled) get("items").firstElementChild.focus({ preventScroll: true });
  }

  get("previous-page").addEventListener("click", () => goToPage(-1));
  get("next-page").addEventListener("click", () => goToPage(1));

  function setView(next) {
    cancelSpeech();
    releaseSquishy(false);
    view = next;
    const playing = view === "play";
    const practicing = view === "practice";
    get("shop").hidden = view !== "shop";
    get("practice").hidden = !practicing;
    get("play-tip").hidden = !playing;
    get("figurine").disabled = !playing;
    get("workspace").classList.toggle("practicing", practicing);
    get("workspace").classList.toggle("play-view", playing);
    get("toggle-practice").textContent = practicing ? "Back to shop" : "Earn coins ✦";
    get("toggle-play").textContent = playing ? "Back to making" : "Play with squishy";
    if (practicing) {
      if (!question) startQuestion();
      get("practice-title").focus({ preventScroll: true });
      hearQuestion();
    } else if (playing) {
      if (musicEnabled === undefined) setMusic(true);
      get("figurine").focus({ preventScroll: true });
    } else {
      get("shop-notice").textContent = "Tap a decoration to use it or buy it.";
      renderShop();
    }
  }

  function setMusic(enabled) {
    musicEnabled = enabled;
    get("music").setAttribute("aria-pressed", enabled);
    squishyAudio.music(enabled);
  }

  get("toggle-practice").addEventListener("click", () => setView(view === "practice" ? "shop" : "practice"));
  get("toggle-play").addEventListener("click", () => setView(view === "play" ? "shop" : "play"));
  get("music").addEventListener("click", () => setMusic(!musicEnabled));

  const toy = get("figurine");

  function compressSquishy(extra = 0) {
    const amount = Math.min(.64, press.texture.squeeze + extra);
    toy.style.setProperty("--compression", 1 - amount);
    toy.style.setProperty("--stretch", 1 + amount * .57);
  }

  function squeezeSquishy(pointerId, x, y) {
    if (view !== "play" || press) return;
    const texture = equippedItem("finish");
    press = { pointerId, texture };
    toy.dataset.pressed = "";
    toy.style.setProperty("--press-x", `${Math.max(24, Math.min(76, x * 100))}%`);
    toy.style.setProperty("--press-y", `${Math.max(65, Math.min(93, y * 100))}%`);
    compressSquishy();
    squishyAudio.squeeze(texture.material);
  }

  function releaseSquishy(sound = true) {
    if (!press) return;
    const { texture } = press;
    press = undefined;
    window.clearTimeout(keyboardRelease);
    delete toy.dataset.pressed;
    toy.style.removeProperty("--compression");
    toy.style.removeProperty("--stretch");
    if (sound) squishyAudio.squeeze(texture.material, true);
  }

  toy.addEventListener("pointerdown", event => {
    if (view !== "play" || press || event.button !== 0) return;
    const bounds = toy.getBoundingClientRect();
    toy.setPointerCapture(event.pointerId);
    squeezeSquishy(event.pointerId, (event.clientX - bounds.left) / bounds.width,
      (event.clientY - bounds.top) / bounds.height);
    press.startY = event.clientY;
  });
  toy.addEventListener("pointermove", event => {
    if (!press || press.pointerId !== event.pointerId) return;
    compressSquishy(Math.min(.18, Math.abs(event.clientY - press.startY) / 220));
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    toy.addEventListener(name, event => {
      if (press?.pointerId === event.pointerId) releaseSquishy(name === "pointerup");
    });
  }
  toy.addEventListener("click", event => {
    if (event.detail !== 0 || view !== "play" || press) return;
    squeezeSquishy(undefined, .5, .8);
    keyboardRelease = window.setTimeout(releaseSquishy, 220);
  });

  get("listen").addEventListener("click", hearQuestion);
  get("next").addEventListener("click", () => {
    if (get("next").hidden) return;
    startQuestion();
    if (question.type === "word") {
      get("listen").focus({ preventScroll: true });
    } else {
      get("answers").firstElementChild.focus({ preventScroll: true });
    }
    hearQuestion();
  });

  window.addEventListener("storage", event => {
    if (event.key !== SAVE_KEY && event.key !== null) return;
    progress = loadProgress();
    renderBalance();
    renderLook();
    if (view === "shop") renderShop();
  });
  window.addEventListener("pagehide", () => {
    cancelSpeech();
    releaseSquishy(false);
    squishyAudio.music(false);
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted && musicEnabled) squishyAudio.music(true);
  });

  renderBalance();
  renderLook();
  renderShop();
})();
