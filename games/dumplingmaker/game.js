(() => {
  "use strict";

  const REWARD = 5;
  const SAVE_KEY = "dumplingmaker.progress.v1";
  const catalog = SQUISHY_CATALOG;
  const PAGE_SIZE = 12;

  const worksheetWords = [
    "he", "she", "can't", "isn't", "to", "get", "no", "yes",
    "down", "go", "where", "my", "by", "here", "saw", "they",
    "was", "little", "put", "what", "do", "like", "have", "home",
    "said", "of", "her", "his", "some", "come", "out", "say", "says", "so"
  ];
  const extraWords = [
    "a", "and", "away", "big", "blue", "can", "find", "for", "four", "help",
    "I", "in", "is", "it", "jump", "look", "make", "me", "not", "one", "play", "red", "run",
    "see", "the", "three", "too", "two", "up", "we", "you", "all", "am", "are", "at", "be",
    "did", "good", "now", "on", "that", "this", "want", "went", "will", "with"
  ];
  const sightWords = [...worksheetWords, ...extraWords];
  // Keep answers distinguishable when the target is spoken.
  const homophones = [["to", "too", "two"], ["for", "four"]];
  const phonics = [
    // Sets 1 and 2: single letters and common groups of letters.
    "[s]un", "[n]et", "[m]ap", "[t]op", "c[a]t", "[r]ug", "p[i]g", "[f]an",
    "[h]at", "c[u]p", "[d]og", "p[o]t", "[c]at", "[k]it", "du[ck]",
    "[b]at", "[p]an", "[l]eg", "[g]um", "b[e]d", "[w]eb", "[th]in", "[y]es",
    "[v]an", "[sh]ip", "fo[x]", "[ch]ip", "ca[tch]", "[z]ip", "[j]am", "e[dge]",
    // Set 3: beginning blends and word endings.
    "[wh]en", "[qu]it", "[sn]ap", "[st]op", "[fl]ag", "[fr]og", "[gr]in",
    "[dr]ip", "[pl]an", "[sm]ell", "jump[ing]", "jump[ed]", "dog[s]", "dish[es]"
  ];
  const blendGroups = [
    ["cat", "cot", "cut"], ["pan", "pen", "pin"], ["hat", "hit", "hot"],
    ["map", "mop", "mat"], ["bag", "bug", "big"], ["net", "nut", "not"],
    ["tap", "tip", "top"], ["bed", "bad", "bud"]
  ];
  const readingTypes = ["word", "word", "phonics", "word", "blend", "word", "spell"];
  const mathTypes = ["add", "subtract", "tens", "twenties", "count"];
  const countingDecks = { 10: [], 20: [] };
  const get = id => document.getElementById(id);
  const defaults = { shape: "dumpling", color: "strawberry", finish: "smooth" };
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
  let phonicsDeck = [];
  let spellingDeck = [];
  let readingNext = true;
  let readingTurn = 0;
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
    for (const group of Object.keys(defaults)) {
      const item = catalog[group].find(entry => entry.id === saved?.equipped?.[group]);
      if (item && (!item.price || owned.includes(item.id))) equipped[group] = item.id;
    }
    const savedCharms = Array.isArray(saved?.charms) ? saved.charms : [saved?.equipped?.charm];
    const charms = [...new Set(savedCharms)].filter(id => id !== "plain" && catalog.charm.some(
      item => item.id === id && (!item.price || owned.includes(id))
    ));
    return { coins, owned, equipped, charms };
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

  function isEquipped(item) {
    if (category !== "charm") return item.id === progress.equipped[category];
    return item.id === "plain" ? progress.charms.length === 0 : progress.charms.includes(item.id);
  }

  function renderLook(animate = false) {
    const shape = equippedItem("shape");
    const color = equippedItem("color");
    const finish = equippedItem("finish");
    const charms = progress.charms.map(id => catalog.charm.find(item => item.id === id));
    const figure = get("figurine");
    drawSquishy(get("squishy-canvas"), shape, color, finish, charms);
    figure.dataset.material = finish.material;
    figure.style.setProperty("--recovery", `${finish.recovery}ms`);
    const charmNames = charms.length > 4 ? [`${charms.length} charms`] : charms.map(item => item.name);
    get("look").textContent = [shape.name, color.name, finish.name, ...charmNames].join(" · ");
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
      const equipped = isEquipped(item);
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
    const equipped = isEquipped(item);
    if (equipped && (category !== "charm" || item.id === "plain" || confirmed)) return;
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
    if (category !== "charm") {
      progress.equipped[category] = item.id;
    } else if (item.id === "plain") {
      progress.charms = [];
    } else if (equipped) {
      progress.charms = progress.charms.filter(id => id !== item.id);
    } else {
      progress.charms.push(item.id);
    }
    saveProgress();
    renderBalance();
    renderLook(true);
    renderShop();
    get("items").querySelector(`[data-item="${item.id}"]`).focus({ preventScroll: true });
    notice.textContent = purchased ? `You bought ${item.name}!`
      : item.id === "plain" ? "All charms removed."
      : equipped ? `${item.name} removed.` : `${item.name} is on your squishy!`;
  }

  function resetShopNotice() {
    get("shop-notice").textContent = category === "charm"
      ? "Tap a charm to add it. Tap it again to remove it."
      : "Tap a decoration to use it or buy it.";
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
      wordDeck = [...shuffle(extraWords), ...shuffle(worksheetWords)];
    }
    const word = wordDeck.pop();
    const sameSound = homophones.find(group => group.includes(word)) || [word];
    const distractors = shuffle(sightWords.filter(option => !sameSound.includes(option))).slice(0, 2);
    return { type: "word", answer: word, options: shuffle([word, ...distractors]) };
  }

  function readingQuestion() {
    const type = readingTypes[readingTurn++ % readingTypes.length];
    if (type === "word") return wordQuestion();
    if (type === "spell") {
      if (!spellingDeck.length) spellingDeck = shuffle(worksheetWords);
      return { type, answer: spellingDeck.pop(), options: [] };
    }
    if (type === "blend") {
      const options = shuffle(blendGroups[randomInteger(0, blendGroups.length - 1)]);
      const answer = options[0];
      return { type, answer, expression: [...answer].join(" · "), options: shuffle(options) };
    }
    if (!phonicsDeck.length) phonicsDeck = shuffle(phonics);
    const [example, before, letters, after] = phonicsDeck.pop().match(/^(.*)\[(.+)\](.*)$/);
    const ending = ["ing", "ed", "s", "es"].includes(letters) && !after;
    const choices = ending ? ["ing", "ed", "s", "es"] : phonics
      .map(entry => entry.match(/\[(.+)\]/)[1]);
    const distractors = shuffle([...new Set(choices)].filter(option => option !== letters)).slice(0, 2);
    return { type, answer: letters, word: before + letters + after,
      position: before ? (after ? "in the middle of" : "at the end of") : "at the start of",
      expression: example.replace(/\[.+\]/, "___"), options: shuffle([letters, ...distractors]) };
  }

  function randomInteger(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function mathQuestion() {
    const type = mathTypes[mathTurn++ % mathTypes.length];
    if (type === "tens" || type === "twenties") return countingQuestion(type === "tens" ? 10 : 20);
    const first = randomInteger(1, type === "add" ? 9 : 10);
    const second = type === "add" ? randomInteger(1, 10 - first)
      : type === "subtract" ? randomInteger(1, first) : 0;
    const answer = type === "subtract" ? first - second : first + second;
    const nearby = Array.from({ length: 11 }, (_, number) => number)
      .filter(number => number !== answer && Math.abs(number - answer) <= 3);
    const options = shuffle([answer, ...shuffle(nearby).slice(0, 2)]);
    return { type, first, second, answer, options };
  }

  function countingQuestion(step) {
    const deck = countingDecks[step];
    if (!deck.length) {
      const remaining = Array.from({ length: 200 / step - 3 }, (_, index) => (index + 4) * step);
      deck.push(...shuffle(remaining), 3 * step);
    }
    const answer = deck.pop();
    const sequence = [answer - 3 * step, answer - 2 * step, answer - step].filter(number => number > 0);
    const nearby = [-2, -1, 1, 2].map(offset => answer + offset * step)
      .filter(number => number > 0 && number <= 200);
    return { type: "sequence", step, sequence, expression: `${sequence.join(", ")}, ?`,
      answer, options: shuffle([answer, ...shuffle(nearby).slice(0, 2)]) };
  }

  function cancelSpeech() {
    activeSpeech = undefined;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    squishyAudio.duck(false);
  }

  function playSpeech(speech, { onStart, onError } = {}) {
    cancelSpeech();
    activeSpeech = speech;
    const hasPreferredVoice = Boolean(speech.voice);
    squishyAudio.duck(true);
    const finish = () => {
      if (activeSpeech !== speech) return;
      activeSpeech = undefined;
      squishyAudio.duck(false);
    };
    if (onStart) speech.addEventListener("start", onStart);
    speech.addEventListener("end", finish);
    speech.addEventListener("error", event => {
      if (activeSpeech !== speech) return;
      const voiceFailed = ["voice-unavailable", "language-unavailable", "network",
        "synthesis-unavailable", "synthesis-failed"].includes(event.error);
      if (hasPreferredVoice && voiceFailed) {
        const fallback = makeSpeech(speech.text, false);
        playSpeech(fallback, { onStart, onError });
        return;
      }
      finish();
      onError?.(event);
    });
    window.speechSynthesis.speak(speech);
  }

  function preferredVoice() {
    const voices = window.speechSynthesis.getVoices?.() || [];
    const candidates = voices.filter(voice => /^en[-_]US$/i.test(voice.lang)
      && (window.navigator?.onLine !== false || voice.localService));
    return candidates.find(voice => voice.localService && /natural|neural|premium|enhanced/i.test(voice.name))
      || candidates.find(voice => /natural|neural|premium|enhanced|^Google US English$/i.test(voice.name))
      || candidates.find(voice => /\bava\b/i.test(voice.name))
      || candidates.find(voice => /\ballison\b/i.test(voice.name));
  }

  function makeSpeech(text, usePreferredVoice = true) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return null;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 0.94;
    const voice = usePreferredVoice ? preferredVoice() : undefined;
    if (voice) speech.voice = voice;
    return speech;
  }

  function audioUnavailable() {
    if (!needsAudio(question.type)) {
      get("practice-notice").textContent = "Audio didn’t play. You can still read the question.";
      return;
    }
    get("practice-notice").textContent = "Audio didn’t play. Try listening again or skip this question.";
    get("next").textContent = "Skip question →";
    get("next").hidden = false;
  }

  function needsAudio(type) {
    return type === "word" || type === "phonics" || type === "spell";
  }

  function spokenQuestion(current) {
    const { type, first, second, answer, step, sequence, word, position } = current;
    switch (type) {
      case "word": return answer;
      case "spell": return `Type the word: ${answer}.`;
      case "phonics": return `Listen: ${word}. What letter or letters go ${position} the word ${word}?`;
      case "blend": return "Sound out the letters on the screen. Tap the word they make.";
      case "count": return "How many dots?";
      case "sequence": return `Count by ${step === 10 ? "tens" : "twenties"}. ${sequence.join(", ")}. What comes next?`;
      default: return `What is ${first} ${type === "add" ? "plus" : "minus"} ${second}?`;
    }
  }

  function hearQuestion() {
    if (answered) return;
    const current = question;
    const speech = makeSpeech(spokenQuestion(current));
    if (!speech) {
      audioUnavailable();
      return;
    }
    const onStart = () => {
      if (view === "practice" && question === current && needsAudio(current.type) && !answered && !get("next").hidden) {
        get("next").hidden = true;
        get("practice-notice").textContent = `${REWARD} coins for a right answer.`;
      }
    };
    const onError = event => {
      if (view === "practice" && question === current
        && !answered && event.error !== "interrupted" && event.error !== "canceled") audioUnavailable();
    };
    playSpeech(speech, { onStart, onError });
  }

  function startQuestion() {
    answered = false;
    question = readingNext ? readingQuestion() : mathQuestion();
    readingNext = !readingNext;
    const { type, first, second } = question;
    const labels = {
      word: "Tap the matching word.",
      spell: "Type the word you hear.",
      phonics: "Listen and fill in the missing letters.",
      blend: "Sound it out. Which word does it make?",
      count: "How many dots?"
    };
    get("question-label").textContent = type === "sequence"
      ? `Count by ${question.step}s. What comes next?` : labels[type] || "What’s the answer?";
    get("listen").disabled = false;
    get("spelling-form").hidden = type !== "spell";
    get("spelling-input").value = "";
    get("spelling-input").disabled = false;
    get("spelling-check").disabled = false;
    get("answers").hidden = type === "spell";
    get("dots").replaceChildren();

    const arithmetic = type === "add" || type === "subtract";
    const expression = arithmetic ? `${first} ${type === "add" ? "+" : "−"} ${second} = ?` : question.expression;
    get("expression").textContent = expression || "";
    get("expression").hidden = !expression;
    get("answers").setAttribute("aria-labelledby", expression ? "question-label expression" : "question-label");
    if (arithmetic || type === "count") {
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
    button.classList.add("right");
    for (const answer of get("answers").children) answer.disabled = true;
    rewardAnswer();
  }

  function rewardAnswer() {
    answered = true;
    get("listen").disabled = true;
    progress.coins += REWARD;
    saveProgress();
    renderBalance();
    get("practice-notice").textContent = `You got it! +${REWARD} coins`;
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
    resetShopNotice();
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
      resetShopNotice();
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
  get("spelling-form").addEventListener("submit", event => {
    event.preventDefault();
    if (view !== "practice" || question.type !== "spell" || answered) return;
    const input = get("spelling-input");
    const word = input.value.trim().toLowerCase().replace(/’/g, "'");
    if (word !== question.answer.toLowerCase()) {
      get("practice-notice").textContent = "Try that spelling again. You can listen one more time.";
      input.focus();
      return;
    }
    input.disabled = true;
    get("spelling-check").disabled = true;
    rewardAnswer();
  });
  get("next").addEventListener("click", () => {
    if (get("next").hidden) return;
    startQuestion();
    if (needsAudio(question.type)) {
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

  window.speechSynthesis?.getVoices?.();
  renderBalance();
  renderLook();
  renderShop();
})();
