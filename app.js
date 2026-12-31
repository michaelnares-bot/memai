function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

let lives = 3;
let gameOver = false;
let elapsedSeconds = 0;
let timerIntervalId = null;
let gameStartTimestamp = null;
let gameGeneration = 0;

const GAME_MODES = ["match", "multiple-choice"];
const MULTIPLE_CHOICE_MAX_OPTIONS = 10;
const MULTIPLE_CHOICE_FEEDBACK_MS = 700;

let activeMode = null;
let mcPool = [];
let mcQueue = [];
let mcIndex = 0;
let mcCorrect = 0;
let mcLocked = false;
let mcAdvanceTimeoutId = null;

function isMultipleChoiceMode() {
  return activeMode === "multiple-choice";
}

function clearMcAdvanceTimeout() {
  if (mcAdvanceTimeoutId !== null) {
    clearTimeout(mcAdvanceTimeoutId);
    mcAdvanceTimeoutId = null;
  }
}

function resetMultipleChoiceState() {
  clearMcAdvanceTimeout();
  mcPool = [];
  mcQueue = [];
  mcIndex = 0;
  mcCorrect = 0;
  mcLocked = false;
  }

function showModeSelector() {
  document.querySelector(".mode-selector")?.removeAttribute("hidden");
}

function hideModeSelector() {
  document.querySelector(".mode-selector")?.setAttribute("hidden", "");
}

function showGroupSelector() {
  document.querySelector(".group-selector")?.removeAttribute("hidden");
}

function hideGroupSelector() {
  document.querySelector(".group-selector")?.setAttribute("hidden", "");
}

function clearPlayArea() {
  document.querySelector(".draggable-names").textContent = "";
  document.querySelector(".image-gallery").textContent = "";
  document.querySelector(".mc-image").style.backgroundImage = "";
  document.querySelector(".mc-choices").textContent = "";
}

function showGameOverDialog() {
  const gameOverMessage = document.querySelector(".game-over");
  if (!gameOverMessage) {
    return;
  }

  const correctValue = document.querySelector("#score-correct");
  const totalValue = document.querySelector("#score-total");
  const gameOverScore = document.querySelector("#game-over-score");
  if (gameOverScore) {
    gameOverScore.textContent = `SCORE: ${correctValue?.textContent || "0"}/${totalValue?.textContent || "0"}`;
  }
  gameOverMessage.hidden = false;
}

function showSuccessDialog() {
  const successMessage = document.querySelector(".success-message");
  if (!successMessage) {
    return;
  }

  const correctValue = document.querySelector("#score-correct");
  const totalValue = document.querySelector("#score-total");
  const congratulationsScore = document.querySelector("#congratulations-score");
  if (congratulationsScore) {
    congratulationsScore.textContent = `SCORE: ${correctValue?.textContent || "0"}/${totalValue?.textContent || "0"}`;
  }

  const groupName = document.body.dataset.groupName || "Gilligan's Island";
  const elapsedTime = formatElapsedTime(elapsedSeconds);
  const successText = successMessage.querySelector(".success-message-text");
  if (successText) {
    successText.textContent = `You got all of the people in ${groupName} correct and finished in ${elapsedTime}`;
  }

  successMessage.hidden = false;
}

function formatElapsedTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function updateTimerDisplay() {
  const timerValue = document.querySelector("#timer-value");
  if (!timerValue) {
    return;
  }

  const formattedTime = formatElapsedTime(elapsedSeconds);
  timerValue.textContent = formattedTime;
  timerValue.setAttribute("aria-label", `Elapsed time ${formattedTime}`);
}

function updateElapsedSecondsFromClock() {
  if (typeof gameStartTimestamp !== "number") {
    return;
  }
  elapsedSeconds = Math.floor((Date.now() - gameStartTimestamp) / 1000);
}

function stopGameTimer() {
  updateElapsedSecondsFromClock();
  if (timerIntervalId !== null) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
  updateTimerDisplay();
}

function startGameTimer() {
  stopGameTimer();
  gameStartTimestamp = Date.now();
  elapsedSeconds = 0;
  updateTimerDisplay();
  timerIntervalId = setInterval(() => {
    updateElapsedSecondsFromClock();
    updateTimerDisplay();
  }, 1000);
}

function clearCardAssignment(card) {
  const label = card.querySelector(".card-label");
  if (!label) {
    return;
  }

  label.textContent = "";
  label.draggable = false;
  card.dataset.assignedName = "";
  card.dataset.lastAttemptName = "";
  card.classList.remove("has-label", "correct", "incorrect");
}

function refreshNameUsage() {
  const assignedNames = new Set(
    Array.from(document.querySelectorAll(".image-card"))
      .map((card) => card.dataset.assignedName)
      .filter(Boolean),
  );

  document.querySelectorAll(".name-box").forEach((box) => {
    const isUsed = assignedNames.has(box.textContent);
    box.classList.toggle("used", isUsed);
    box.setAttribute("aria-disabled", String(isUsed));
  });
}

function refreshScore() {
  const cards = Array.from(document.querySelectorAll(".image-card"));
  const correctCount = cards.filter(
    (card) =>
      card.dataset.assignedName &&
      card.dataset.assignedName === card.dataset.secret,
  ).length;

  const correctValue = document.querySelector("#score-correct");
  const totalValue = document.querySelector("#score-total");
  const scoreBoard = document.querySelector(".score-board");
  const successMessage = document.querySelector(".success-message");

  if (correctValue) {
    correctValue.textContent = String(correctCount);
  }
  if (totalValue) {
    totalValue.textContent = String(cards.length);
  }
  if (scoreBoard) {
    scoreBoard.setAttribute("aria-label", `Character match score: ${correctCount} out of ${cards.length}`);
  }
  if (successMessage) {
    const isComplete = cards.length > 0 && correctCount === cards.length;
    const groupName = document.body.dataset.groupName || "Gilligan's Island";
    const elapsedTime = formatElapsedTime(elapsedSeconds);
    const congratulationsScore = document.querySelector("#congratulations-score");
    if (congratulationsScore) {
      congratulationsScore.textContent = `SCORE: ${correctCount}/${cards.length} • TIME: ${elapsedTime}`;
    }
    const successText = successMessage.querySelector(".success-message-text");
    if (successText) {
      successText.textContent = `You got all of the people in ${groupName} correct and finished in ${elapsedTime}`;
    }
    if (isComplete) {
      stopGameTimer();
    }
    successMessage.hidden = !isComplete;
  }
}

function loseLife(card, draggedName) {
  if (gameOver) {
    return;
  }

  const previousAttempt = card.dataset.lastAttemptName;
  if (previousAttempt === draggedName) {
    return;
  }

  card.dataset.lastAttemptName = draggedName;
  lives = Math.max(0, lives - 1);

  const livesValue = document.querySelector("#lives-value");
  const scoreBoard = document.querySelector(".score-board");
  if (livesValue) {
    livesValue.textContent = String(lives);
    livesValue.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"}`);
  }
  if (scoreBoard) {
    scoreBoard.classList.remove("losing-life");
    void scoreBoard.offsetWidth;
    scoreBoard.classList.add("losing-life");
  }

    if (lives === 0) {
    gameOver = true;
    stopGameTimer();
    showGameOverDialog();
  }
}

function applyDroppedName(card, draggedName, sourceCardId = null) {
  if (gameOver) {
    return;
  }

  const secretValue = card.dataset.secret;
  const label = card.querySelector(".card-label");

  if (!label || !draggedName) {
    return;
  }

  if (sourceCardId && sourceCardId !== card.dataset.cardId) {
    const sourceCard = document.querySelector(`.image-card[data-card-id="${sourceCardId}"]`);
    if (sourceCard) {
      clearCardAssignment(sourceCard);
    }
  }

  label.textContent = draggedName;
  label.draggable = false;
  card.classList.add("has-label");
  card.classList.remove("correct", "incorrect");
  card.dataset.assignedName = draggedName === secretValue ? draggedName : "";

  if (draggedName === secretValue) {
    card.classList.add("correct");
    card.dataset.lastAttemptName = "";
  } else {
    card.classList.add("incorrect");
    loseLife(card, draggedName);
  }

  refreshNameUsage();
  refreshScore();
}

function parseDragPayload(dataTransfer) {
  const rawPayload = dataTransfer.getData("application/x-memai-drag");
  if (rawPayload) {
    try {
      const payload = JSON.parse(rawPayload);
      if (payload && typeof payload.name === "string") {
        return payload;
      }
    } catch {
      // Fallback to text/plain below.
    }
  }

  const fallbackName = dataTransfer.getData("text/plain");
  if (!fallbackName) {
    return null;
  }

  return {
    name: fallbackName,
    source: "name-box",
    sourceCardId: null,
  };
}

async function loadCharacterPayload() {
  const normalizePayload = (payload, sourceName) => {
    if (!payload || !Array.isArray(payload.characters)) {
      throw new Error(`${sourceName} does not contain a valid characters array`);
    }

    window.memaiCharactersData = payload;
    return payload;
  };

  const loadFromIframe = () =>
    new Promise((resolve, reject) => {
      const frame = document.createElement("iframe");
      frame.style.display = "none";
      frame.src = "./characters.json";

      const cleanup = () => {
        frame.remove();
      };

      frame.addEventListener("load", () => {
        try {
          const text = frame.contentDocument?.body?.textContent?.trim();
          if (!text) {
            cleanup();
            reject(new Error("characters.json iframe returned empty content"));
            return;
          }

          const payload = JSON.parse(text);
          cleanup();
          resolve(payload);
        } catch (error) {
          cleanup();
          reject(new Error(`Unable to parse characters.json from iframe: ${error.message}`));
        }
      });

      frame.addEventListener("error", () => {
        cleanup();
        reject(new Error("characters.json iframe load failed"));
      });

      document.body.append(frame);
    });

  try {
    const response = await fetch("./characters.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load characters.json (${response.status})`);
    }

    const payload = await response.json();
    return normalizePayload(payload, "characters.json");
  } catch (fetchError) {
    console.warn("Fetch load failed for characters.json, trying iframe fallback.", fetchError);
  }

  try {
    const iframePayload = await loadFromIframe();
    return normalizePayload(iframePayload, "characters.json iframe");
  } catch (iframeError) {
    console.warn("Iframe load failed for characters.json, trying characters-data.js fallback.", iframeError);
  }

  if (window.memaiCharactersData && Array.isArray(window.memaiCharactersData.characters)) {
    return normalizePayload(window.memaiCharactersData, "characters-data.js fallback");
  }

  throw new Error("Unable to load character data from characters.json or characters-data.js");
}

async function loadGroupCharacters(groupName) {
  const payload = await loadCharacterPayload();
  if (!Array.isArray(payload.characters)) {
    throw new Error("Character data must include a characters array");
  }

  const groupCharacters = payload.characters.filter(
    (item) =>
      item &&
      item.Group === groupName &&
      typeof item.Character === "string" &&
      typeof item.Picture === "string",
  );

  if (groupCharacters.length === 0) {
    throw new Error(`No characters found for group: ${groupName}`);
  }

  return groupCharacters;
}

function renderGallery(characters) {
  const namesContainer = document.querySelector(".draggable-names");
  const galleryContainer = document.querySelector(".image-gallery");

  if (!namesContainer || !galleryContainer) {
    throw new Error("Gallery containers are missing from index.html");
  }

  namesContainer.textContent = "";
  galleryContainer.textContent = "";

  const shuffledNames = shuffle(characters);
  const shuffledCards = shuffle(characters);

  shuffledNames.forEach((character) => {
    const nameBox = document.createElement("div");
    nameBox.className = "name-box";
    nameBox.draggable = true;
    nameBox.textContent = character.Character;
    namesContainer.append(nameBox);
  });

  shuffledCards.forEach((character, index) => {
    const card = document.createElement("div");
    card.className = "image-card";
    card.dataset.cardId = `card-${index}`;
    card.dataset.secret = character.Character;
    card.dataset.assignedName = "";
    card.style.backgroundImage = `url("images/${encodeURIComponent(character.Picture)}")`;

    const label = document.createElement("div");
    label.className = "card-label";
    label.draggable = false;
    card.append(label);
    galleryContainer.append(card);
  });
}

function buildMultipleChoiceOptions(character, characters) {
  const distractors = shuffle(
    characters.filter((item) => item.Character !== character.Character),
  ).slice(0, MULTIPLE_CHOICE_MAX_OPTIONS - 1);

  return shuffle([character, ...distractors]);
}

function renderMultipleChoiceRound() {
  const imageElement = document.querySelector(".mc-image");
  const choicesContainer = document.querySelector(".mc-choices");

  if (!imageElement || !choicesContainer) {
    throw new Error("Multiple choice containers are missing from index.html");
  }

  const character = mcQueue[mcIndex];
  if (!character) {
    return;
  }

  mcLocked = false;
  imageElement.style.backgroundImage = `url("images/${encodeURIComponent(character.Picture)}")`;
  imageElement.setAttribute("aria-label", `Character ${mcIndex + 1} of ${mcQueue.length}`);

  choicesContainer.textContent = "";
  buildMultipleChoiceOptions(character, mcPool).forEach((option) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mc-choice";
    button.textContent = option.Character;
    button.dataset.choice = option.Character;
    button.addEventListener("click", () => answerMultipleChoice(button));
    choicesContainer.append(button);
  });
}

function finishMultipleChoice() {
  clearMcAdvanceTimeout();
  stopGameTimer();
  mcLocked = true;

  if (mcCorrect === mcQueue.length) {
    showSuccessDialog();
  } else {
    showGameOverDialog();
  }
}

function advanceMultipleChoice() {
  mcIndex += 1;
  if (mcIndex >= mcQueue.length) {
    finishMultipleChoice();
    return;
  }

  renderMultipleChoiceRound();
}

function answerMultipleChoice(button) {
  if (mcLocked || gameOver) {
    return;
  }

    mcLocked = true;

  const choicesContainer = document.querySelector(".mc-choices");
  const correctName = mcQueue[mcIndex].Character;
  const isCorrect = button.dataset.choice === correctName;

  if (isCorrect) {
    mcCorrect += 1;
  }

  choicesContainer.querySelectorAll(".mc-choice").forEach((choice) => {
    choice.disabled = true;
    if (choice.dataset.choice === correctName) {
      choice.classList.add("correct");
    } else if (choice === button) {
      choice.classList.add("incorrect");
    }
  });

  const correctValue = document.querySelector("#score-correct");
  const totalValue = document.querySelector("#score-total");
  const scoreBoard = document.querySelector(".score-board");
  if (correctValue) {
    correctValue.textContent = String(mcCorrect);
  }
  if (totalValue) {
    totalValue.textContent = String(mcQueue.length);
  }
  if (scoreBoard) {
    scoreBoard.setAttribute(
      "aria-label",
      `Multiple choice score: ${mcCorrect} out of ${mcQueue.length}`,
    );
  }

  clearMcAdvanceTimeout();
  mcAdvanceTimeoutId = setTimeout(() => {
    mcAdvanceTimeoutId = null;
    advanceMultipleChoice();
  }, MULTIPLE_CHOICE_FEEDBACK_MS);
}

function startMultipleChoiceRound(characters) {
  resetMultipleChoiceState();
  mcPool = characters;
  mcQueue = shuffle(characters);
  const totalValue = document.querySelector("#score-total");
  if (totalValue) {
    totalValue.textContent = String(mcQueue.length);
  }
  renderMultipleChoiceRound();
}

function initializeGallery() {
  const nameBoxes = document.querySelectorAll(".name-box");
  const imageCards = document.querySelectorAll(".image-card");
  const namesContainer = document.querySelector(".draggable-names");
  let draggedBox = null;
  let isPointerDragging = false;
  let offsetX = 0;
  let offsetY = 0;
  let draggedLabel = null;
  let draggedLabelCard = null;
  let draggedLabelSource = null;
  let dragPointerX = 0;
  let dragPointerY = 0;
  let dragPointerType = "";
  let autoScrollFrame = null;
  let selectedName = null;
  let nameDragStartX = 0;
  let nameDragStartY = 0;
  let nameDidMove = false;
  let labelDragStartX = 0;
  let labelDragStartY = 0;
  let labelDidMove = false;

  const isCardProtectedByNameTray = (card) => {
    if (!namesContainer || window.innerWidth > 768) {
      return false;
    }

    const trayRect = namesContainer.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();

    return (
      trayRect.left < cardRect.right &&
      trayRect.right > cardRect.left &&
      trayRect.top < cardRect.bottom &&
      trayRect.bottom > cardRect.top
    );
  };

  const refreshCardProtection = () => {
    imageCards.forEach((card) => {
      card.classList.toggle(
        "name-tray-overlap",
        isCardProtectedByNameTray(card),
      );
    });
  };

  refreshCardProtection();
  window.addEventListener("scroll", refreshCardProtection, { passive: true });
  window.addEventListener("resize", refreshCardProtection);

  const stopAutoScroll = () => {
    if (autoScrollFrame) {
      cancelAnimationFrame(autoScrollFrame);
      autoScrollFrame = null;
    }
  };

  const updateDragHover = () => {
    if (!dragPointerType) return;

    imageCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const isHovering =
        dragPointerX >= rect.left &&
        dragPointerX <= rect.right &&
        dragPointerY >= rect.top &&
        dragPointerY <= rect.bottom;

      card.classList.toggle(
        "drag-over",
        isHovering && !isCardProtectedByNameTray(card),
      );
    });
  };

  const runAutoScroll = () => {
    if (!draggedBox && !draggedLabel) {
      stopAutoScroll();
      return;
    }

    const edgeSize = 110;
    let scrollAmount = 0;

    if (dragPointerY < edgeSize) {
      scrollAmount = -Math.ceil((edgeSize - dragPointerY) / 7);
    } else if (dragPointerY > window.innerHeight - edgeSize) {
      scrollAmount = Math.ceil((dragPointerY - (window.innerHeight - edgeSize)) / 7);
    }

    if (scrollAmount !== 0) {
      window.scrollBy({ top: scrollAmount, behavior: "auto" });
      updateDragHover();
    }

    autoScrollFrame = requestAnimationFrame(runAutoScroll);
  };

  const startAutoScroll = (e) => {
    dragPointerX = e.clientX;
    dragPointerY = e.clientY;
    dragPointerType = e.pointerType;

    if (dragPointerType === "touch" || dragPointerType === "pen") {
      if (!autoScrollFrame) {
        autoScrollFrame = requestAnimationFrame(runAutoScroll);
      }
    }
  };

  nameBoxes.forEach((box) => {
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (box.classList.contains("used")) return;
      const rect = box.getBoundingClientRect();

      draggedBox = box;
      isPointerDragging = true;
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      box.style.width = `${rect.width}px`;
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.classList.add("dragging");
      box.setPointerCapture?.(e.pointerId);
      nameDragStartX = e.clientX;
      nameDragStartY = e.clientY;
      nameDidMove = false;
      startAutoScroll(e);

      e.preventDefault();
    });
  });

  document.addEventListener("pointermove", (e) => {
    if (draggedBox || draggedLabel) {
      startAutoScroll(e);
      if (e.cancelable) {
        e.preventDefault();
      }
    }

    if (draggedLabel) {
      if (
        Math.hypot(e.clientX - labelDragStartX, e.clientY - labelDragStartY) > 8
      ) {
        labelDidMove = true;
      }
      draggedLabel.style.left = `${e.clientX - offsetX}px`;
      draggedLabel.style.top = `${e.clientY - offsetY}px`;

      imageCards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const isHovering =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;

        card.classList.toggle(
          "drag-over",
          isHovering && !isCardProtectedByNameTray(card),
        );
      });
      return;
    }

    if (!isPointerDragging || !draggedBox) return;

    if (
      Math.hypot(e.clientX - nameDragStartX, e.clientY - nameDragStartY) > 8
    ) {
      nameDidMove = true;
    }

    draggedBox.style.left = `${e.clientX - offsetX}px`;
    draggedBox.style.top = `${e.clientY - offsetY}px`;

    imageCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const isHovering =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isHovering && !isCardProtectedByNameTray(card)) {
        card.classList.add("drag-over");
      } else {
        card.classList.remove("drag-over", "correct", "incorrect");
      }
    });
  });

  document.addEventListener("pointerup", (e) => {
    stopAutoScroll();
    dragPointerType = "";

    if (draggedLabel) {
      let droppedCard = null;

      imageCards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const isHovering =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;

        card.classList.remove("drag-over");
        if (isHovering) {
          droppedCard = card;
        }
      });

      if (!labelDidMove) {
        const movedName = draggedLabel.textContent;
        clearCardAssignment(draggedLabelCard);
        refreshNameUsage();
        refreshScore();
        selectedName = movedName;
        document.querySelectorAll(".name-box").forEach((box) => {
          box.classList.toggle(
            "selected-name",
            box.textContent === selectedName && !box.classList.contains("used"),
          );
        });
      } else       if (droppedCard && !isCardProtectedByNameTray(droppedCard)) {
        applyDroppedName(droppedCard, draggedLabel.textContent, draggedLabelCard?.dataset.cardId);
      }

      if (draggedLabelSource) {
        draggedLabelSource.style.visibility = "";
      }
      draggedLabel.remove();
      draggedLabel = null;
      draggedLabelCard = null;
      draggedLabelSource = null;
      labelDidMove = false;
      return;
    }

    if (!isPointerDragging || !draggedBox) {
      imageCards.forEach((card) => {
        card.classList.remove("drag-over");
      });
      isPointerDragging = false;
      draggedBox = null;
      return;
    }

    imageCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const isHovering =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isHovering && !isCardProtectedByNameTray(card)) {
        card.classList.remove("drag-over");
        applyDroppedName(card, draggedBox.textContent);
      } else {
        card.classList.remove("drag-over");

        if (
          (e.pointerType === "touch" || e.pointerType === "pen") &&
          !nameDidMove
        ) {
          selectedName = draggedBox.textContent;
          document.querySelectorAll(".name-box").forEach((box) => {
            box.classList.toggle(
              "selected-name",
              box.textContent === selectedName && !box.classList.contains("used"),
            );
          });
        }
      }
    });

    draggedBox.style.left = "";
    draggedBox.style.top = "";
    draggedBox.style.width = "";
    draggedBox.classList.remove("dragging");
    isPointerDragging = false;
    draggedBox = null;
    nameDidMove = false;
  });

  document.addEventListener("pointercancel", () => {
    stopAutoScroll();
    dragPointerType = "";

    if (draggedLabelSource) {
      draggedLabelSource.style.visibility = "";
    }
    draggedLabel?.remove();
    draggedLabel = null;
    draggedLabelCard = null;
    draggedLabelSource = null;

    if (draggedBox) {
      draggedBox.style.left = "";
      draggedBox.style.top = "";
      draggedBox.style.width = "";
      draggedBox.classList.remove("dragging");
    }
    draggedBox = null;
    isPointerDragging = false;

    imageCards.forEach((card) => card.classList.remove("drag-over"));
  });

  nameBoxes.forEach((box) => {
    box.addEventListener("dragstart", (e) => {
      if (box.classList.contains("used")) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("text/plain", box.textContent);
      e.dataTransfer.setData(
        "application/x-memai-drag",
        JSON.stringify({
          name: box.textContent,
          source: "name-box",
          sourceCardId: null,
        }),
      );
    });
  });

  imageCards.forEach((card) => {
    const label = card.querySelector(".card-label");
    if (!label) return;

    label.draggable = false;
    label.addEventListener("pointerdown", (e) => {
      if (!label.textContent) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const rect = label.getBoundingClientRect();
      const ghost = document.createElement("div");
      ghost.className = "name-box dragging-name-ghost";
      ghost.textContent = label.textContent;
      ghost.style.position = "fixed";
      ghost.style.display = "block";
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = "max-content";
      ghost.style.maxWidth = "none";
      ghost.style.transform = "none";
      ghost.style.pointerEvents = "none";
      ghost.style.zIndex = "2000";
      ghost.style.visibility = "visible";
      ghost.style.opacity = "1";
      document.body.append(ghost);

      draggedLabel = ghost;
      draggedLabelCard = card;
      draggedLabelSource = label;
      offsetX = ghost.offsetWidth / 2;
      offsetY = ghost.offsetHeight / 2;
      labelDragStartX = e.clientX;
      labelDragStartY = e.clientY;
      labelDidMove = false;
      ghost.style.left = `${e.clientX - offsetX}px`;
      ghost.style.top = `${e.clientY - offsetY}px`;
      label.style.visibility = "hidden";
      label.setPointerCapture?.(e.pointerId);
      startAutoScroll(e);

      e.preventDefault();
      e.stopPropagation();
    });

    label.addEventListener("dragstart", (e) => {
      if (!label.textContent) {
        e.preventDefault();
        return;
      }

      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", label.textContent);
      e.dataTransfer.setData(
        "application/x-memai-drag",
        JSON.stringify({
          name: label.textContent,
          source: "card-label",
          sourceCardId: card.dataset.cardId,
        }),
      );
    });
  });

  imageCards.forEach((card) => {
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      if (!isCardProtectedByNameTray(card)) {
        card.classList.add("drag-over");
      } else {
        card.classList.remove("drag-over");
      }
    });

    card.addEventListener("dragenter", (e) => {
      e.preventDefault();
      if (!isCardProtectedByNameTray(card)) {
        card.classList.add("drag-over");
      }
    });

    card.addEventListener("dragleave", (e) => {
      if (e.target === card) {
        card.classList.remove("drag-over");
      }
    });

    card.addEventListener("click", (e) => {
      if (e.target.closest(".card-label")) {
        return;
      }
      if (!selectedName || gameOver) {
        return;
      }
      if (isCardProtectedByNameTray(card)) {
        return;
      }

      applyDroppedName(card, selectedName);
      selectedName = null;
      document.querySelectorAll(".name-box").forEach((box) => {
        box.classList.remove("selected-name");
      });
    });

    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("drag-over");
      if (isCardProtectedByNameTray(card)) {
        return;
      }
      const payload = parseDragPayload(e.dataTransfer);
      if (!payload) {
        return;
      }
      applyDroppedName(card, payload.name, payload.sourceCardId);
    });
  });
}

async function initializeWebsite() {
  const gallerySection = document.querySelector("#gallery");

  if (!gallerySection) {
    throw new Error("Could not find gallery section");
  }

    const startGroupGame = async (groupName, mode = activeMode) => {
    if (!GAME_MODES.includes(mode)) {
      throw new Error(`Unknown game mode: ${mode}`);
    }

    const generation = ++gameGeneration;
    activeMode = mode;
    document.body.dataset.gameMode = mode;
    document.body.dataset.groupName = groupName;
    document.body.classList.toggle(
      "category-gilligans-island",
      groupName === "Gilligan's Island",
    );
    document.body.classList.toggle("category-cowboys", groupName === "Cowboys");
    document.body.classList.toggle("category-aliens", groupName === "Aliens");
    document.body.classList.toggle("category-kids", groupName === "Kids!");
    document.body.classList.toggle("category-youtubers", groupName === "Youtubers");
    document.body.classList.toggle("category-mascots", groupName === "Mascots");
    stopGameTimer();
    lives = 3;
    gameOver = false;
    elapsedSeconds = 0;
    updateTimerDisplay();
    document.body.classList.add("game-active");
    hideModeSelector();
    hideGroupSelector();
    document.querySelector(".group-selector")?.classList.add("group-selector-compact");
    const currentCategory = document.querySelector("#current-category");
    if (currentCategory) {
      currentCategory.textContent = groupName;
    }

    const livesValue = document.querySelector("#lives-value");
    if (livesValue) {
      livesValue.textContent = "3";
      livesValue.setAttribute("aria-label", "3 lives");
    }
    document.querySelector(".game-over")?.setAttribute("hidden", "");
    document.querySelector(".success-message")?.setAttribute("hidden", "");

    document.querySelectorAll(".group-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.group === groupName);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });

    const characters = await loadGroupCharacters(groupName);
    if (generation !== gameGeneration) {
      return;
    }

    if (mode === "multiple-choice") {
      startMultipleChoiceRound(characters);
    } else {
      startGame(characters);
    }
  };

  const startGame = (characters) => {
    renderGallery(characters);
    initializeGallery();
    refreshScore();
    startGameTimer();
  };

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.mode;
      activeMode = mode;
      document.body.dataset.gameMode = mode;
      document.querySelectorAll(".mode-button").forEach((item) => {
        item.classList.toggle("active", item === button);
      });
      showGroupSelector();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  document.querySelectorAll(".group-button").forEach((button) => {
    button.addEventListener("click", () => {
      startGroupGame(button.dataset.group).catch((error) => {
        gallerySection.textContent = error.message;
        throw error;
      });
    });
  });

  const tryAgainButton = document.querySelector(".try-again-button");
  tryAgainButton?.addEventListener("click", () => {
    const activeGroup = document.body.dataset.groupName;
    if (activeGroup) {
      startGroupGame(activeGroup).catch((error) => {
        gallerySection.textContent = error.message;
      });
    }
  });

  const retrySuccessButton = document.querySelector(".retry-button");
  retrySuccessButton?.addEventListener("click", () => {
    const activeGroup = document.body.dataset.groupName;
    if (activeGroup) {
      startGroupGame(activeGroup).catch((error) => {
        gallerySection.textContent = error.message;
      });
    }
  });

  const returnToCategorySelector = () => {
    stopGameTimer();
    document.body.classList.remove("game-active");
    gameGeneration += 1;
    document.body.classList.remove("category-gilligans-island", "category-cowboys", "category-aliens", "category-kids", "category-youtubers", "category-mascots");
    document.querySelector(".group-selector")?.classList.remove("group-selector-compact");
    document.querySelector(".success-message")?.setAttribute("hidden", "");
    document.querySelector(".game-over")?.setAttribute("hidden", "");
    clearPlayArea();
    resetMultipleChoiceState();
    document.body.dataset.groupName = "";
    lives = 3;
    gameOver = false;
    elapsedSeconds = 0;
    updateTimerDisplay();
    document.querySelectorAll(".group-button").forEach((item) => item.classList.remove("active"));
    showGroupSelector();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  document.querySelectorAll(".choose-category-button").forEach((button) => {
    button.addEventListener("click", returnToCategorySelector);
  });

  document.querySelectorAll(".change-mode-button").forEach((button) => {
    button.addEventListener("click", () => {
      returnToCategorySelector();
      activeMode = null;
      document.body.dataset.gameMode = "";
      document.querySelectorAll(".mode-button").forEach((item) => item.classList.remove("active"));
      hideGroupSelector();
      showModeSelector();
    });
  });

  const categoryMenuButton = document.querySelector(".category-menu-button");
  const categoryMenu = document.querySelector(".category-menu");

  const closeCategoryMenu = () => {
    if (!categoryMenu || !categoryMenuButton) return;
    categoryMenu.hidden = true;
    categoryMenuButton.setAttribute("aria-expanded", "false");
  };

  const openCategoryMenu = async () => {
    if (!categoryMenu || !categoryMenuButton) return;

    const payload = await loadCharacterPayload();
    const categories = [
      ...new Set(
        payload.characters
          .map((item) => item.Group)
          .filter((groupName) => typeof groupName === "string"),
      ),
    ];

    categoryMenu.textContent = "";
    categories.forEach((category) => {
      const item = document.createElement("button");
      item.className = "category-menu-button-item";
      item.type = "button";
      item.setAttribute("role", "menuitem");
      item.textContent = category;
      item.dataset.category = category;
            item.addEventListener("click", () => {
        closeCategoryMenu();
        startGroupGame(category, activeMode).catch((error) => {
          gallerySection.textContent = error.message;
        });
      });
      categoryMenu.append(item);
    });

    categoryMenu.hidden = false;
    categoryMenuButton.setAttribute("aria-expanded", "true");
  };

  categoryMenuButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (categoryMenu?.hidden) {
      openCategoryMenu().catch((error) => {
        gallerySection.textContent = error.message;
      });
    } else {
      closeCategoryMenu();
    }
  });

  document.addEventListener("click", (event) => {
    if (
      categoryMenu &&
      !categoryMenu.hidden &&
      !categoryMenu.contains(event.target) &&
      !categoryMenuButton?.contains(event.target)
    ) {
      closeCategoryMenu();
    }
  });

  const scoreBoard = document.querySelector(".score-board");
  const updateCompactScore = () => {
    if (!scoreBoard) return;

    const shouldCompact = window.innerWidth <= 768 && window.scrollY > 80;
    scoreBoard.classList.toggle("compact", shouldCompact);
    document.body.classList.toggle("score-compact", shouldCompact);
  };

    updateCompactScore();
  window.addEventListener("scroll", updateCompactScore, { passive: true });
  window.addEventListener("resize", updateCompactScore);

  hideGroupSelector();
  showModeSelector();
}

if (typeof document !== "undefined") {
  initializeWebsite().catch((error) => {
    const gallerySection = document.querySelector("#gallery");
    if (gallerySection) {
      gallerySection.textContent = error.message;
    }
    throw error;
  });
}
