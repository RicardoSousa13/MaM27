const hero = document.querySelector(".hero");
const titleLines = document.querySelectorAll(".title-line");
const layers = [];
const metricSpans = [];
const weightPairs = new Map();
const layerColors = ["#DEDEDE", "#606060", "#F0F0F0", "#000000"];
const initialPattern = [300, 400, 300, 900, 500, 300, 700, 900];
const maxBlackGlyphsOnTopLayer = 11;
const frameInterval = 1000 / 60;
const pointerDeadZone = 5;
const weightEase = 0.24;

function getSeed(lineIndex, layerIndex, characterIndex, salt) {
  const seed = Math.sin((lineIndex + 1) * 12.9898 + (layerIndex + 1) * 78.233 + (characterIndex + 1) * 37.719 + salt * 19.19) * 43758.5453;
  return seed - Math.floor(seed);
}

function createLayers(line, lineIndex) {
  const text = line.dataset.text;
  line.dataset.lineIndex = String(lineIndex);

  layerColors.forEach((color, layerIndex) => {
    const layer = document.createElement("span");
    layer.className = "title-layer";
    layer.style.setProperty("--layer-color", color);

    Array.from(text).forEach((character, characterIndex) => {
      if (character === " ") {
        const space = document.createElement("span");
        space.className = "title-space";
        space.setAttribute("aria-hidden", "true");
        space.dataset.character = character;
        layer.append(space);
        metricSpans.push(space);
        return;
      }

      const glyph = document.createElement("span");
      const phaseLayerIndex = layerIndex === 3 ? 1 : layerIndex;
      const patternIndex = (characterIndex + phaseLayerIndex * 2) % initialPattern.length;
      const pairedBaseWeight = initialPattern[patternIndex];
      const initialWeight = layerIndex === 3 ? 1000 - pairedBaseWeight : pairedBaseWeight;
      glyph.className = "title-glyph";
      glyph.textContent = character;
      glyph.dataset.lineIndex = String(lineIndex);
      glyph.dataset.characterIndex = String(characterIndex);
      glyph.dataset.layerIndex = String(layerIndex);
      glyph.dataset.phase = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 1) * Math.PI * 2);
      glyph.dataset.phaseTwo = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 2) * Math.PI * 2);
      glyph.dataset.phaseThree = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 3) * Math.PI * 2);
      glyph.dataset.currentWeight = String(initialWeight);
      glyph.dataset.character = character;
      glyph.style.setProperty("--glyph-weight", initialWeight);
      layer.append(glyph);
      metricSpans.push(glyph);
      layers.push(glyph);

      if (layerIndex === 1 || layerIndex === 3) {
        const pairKey = `${lineIndex}-${characterIndex}`;
        if (!weightPairs.has(pairKey)) weightPairs.set(pairKey, {});
        weightPairs.get(pairKey)[layerIndex] = glyph;
      }
    });

    line.append(layer);
  });
}

titleLines.forEach(createLayers);

let heroBounds = hero.getBoundingClientRect();
let pointerX = heroBounds.left + heroBounds.width / 2;
let pointerY = heroBounds.top + heroBounds.height / 2;
let targetPointerX = pointerX;
let targetPointerY = pointerY;
let lastInputX = pointerX;
let lastInputY = pointerY;
let pointerSpeed = 0;
let targetPointerSpeed = 0;
let pointerDirection = 0;
let targetPointerDirection = 0;
let animationFrame = 0;
let geometryFrame = 0;
let lastFrame = 0;

function cacheGlyphPositions() {
  heroBounds = hero.getBoundingClientRect();
  const titleFontSize = Number.parseFloat(getComputedStyle(document.querySelector(".hero-title")).fontSize);
  titleLines.forEach((line) => {
    line.style.top = `${Number(line.dataset.lineIndex) * titleFontSize * 0.65}px`;
    line.style.height = `${titleFontSize * 0.65}px`;
  });
  const measureCanvas = document.createElement("canvas");
  const context = measureCanvas.getContext("2d");
  const referenceStyle = getComputedStyle(titleLines[0].querySelector(".title-layer"));
  const titleStyle = getComputedStyle(titleLines[0]);
  const fontSize = Number.parseFloat(referenceStyle.fontSize);
  const letterSpacing = Number.parseFloat(titleStyle.letterSpacing) || 0;
  context.font = `400 ${fontSize}px ${referenceStyle.fontFamily}`;

  metricSpans.forEach((span) => {
    const advance = context.measureText(span.dataset.character).width + letterSpacing;
    span.style.width = `${Math.max(0, advance)}px`;
  });

  layers.forEach((glyph) => {
    const bounds = glyph.getBoundingClientRect();
    glyph.dataset.centerX = String(bounds.left + bounds.width / 2);
    glyph.dataset.centerY = String(bounds.top + bounds.height / 2);
  });
}

function schedulePositionCache() {
  if (geometryFrame) return;
  geometryFrame = requestAnimationFrame(() => {
    geometryFrame = 0;
    cacheGlyphPositions();
  });
}

cacheGlyphPositions();
if (document.fonts?.ready) document.fonts.ready.then(cacheGlyphPositions);
window.addEventListener("resize", schedulePositionCache, { passive: true });

function setAppliedWeight(glyph, weight) {
  const roundedWeight = Math.round(weight / 10) * 10;
  if (roundedWeight === Number(glyph.dataset.currentWeight)) return;
  glyph.dataset.currentWeight = String(roundedWeight);
  glyph.style.setProperty("--glyph-weight", roundedWeight);
}

function setPointerPosition(event) {
  const deltaX = event.clientX - lastInputX;
  const deltaY = event.clientY - lastInputY;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < pointerDeadZone) return;

  lastInputX = event.clientX;
  lastInputY = event.clientY;
  targetPointerX = event.clientX;
  targetPointerY = event.clientY;
  targetPointerSpeed = Math.min(1, distance / 48);
  targetPointerDirection = Math.atan2(deltaY, deltaX);

  if (!animationFrame) animationFrame = requestAnimationFrame(updateWeights);
}

function getPointerInfluence(glyph) {
  const dx = pointerX - Number(glyph.dataset.centerX);
  const dy = pointerY - Number(glyph.dataset.centerY);
  const radius = Math.max(46, Math.min(115, heroBounds.width * 0.065));
  const proximity = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
  return proximity * proximity * (3 - 2 * proximity);
}

function getMovementWeight(glyph) {
  const phase = Number(glyph.dataset.phase);
  const phaseTwo = Number(glyph.dataset.phaseTwo);
  const phaseThree = Number(glyph.dataset.phaseThree);
  const pointerXRatio = (pointerX - heroBounds.left) / heroBounds.width;
  const pointerYRatio = (pointerY - heroBounds.top) / heroBounds.height;
  const movement = pointerSpeed * 2.8;
  const firstWave = Math.sin(pointerXRatio * 6.1 + pointerYRatio * 3.8 + phase + pointerDirection * 0.55 + movement);
  const secondWave = Math.sin(pointerXRatio * 3.4 - pointerYRatio * 5.2 + phaseTwo - pointerDirection * 0.9 - movement * 0.7);
  const thirdWave = Math.cos(pointerYRatio * 6.3 + phaseThree * 1.4 + pointerXRatio * 2.6 + movement * 0.45);
  const combinedWave = firstWave * 0.54 + secondWave * 0.31 + thirdWave * 0.15;
  const contrastWave = Math.sign(combinedWave) * Math.pow(Math.abs(combinedWave), 0.52);
  return 300 + ((contrastWave + 1) / 2) * 600;
}

function easeSingleWeight(glyph, targetWeight, allowBlack = true) {
  if (Number(glyph.dataset.layerIndex) === 3 && !allowBlack) targetWeight = Math.min(890, targetWeight);
  const currentWeight = Number(glyph.dataset.currentWeight);
  const roundedTarget = Math.round(targetWeight / 10) * 10;
  const difference = roundedTarget - currentWeight;
  if (Math.abs(difference) < 16) {
    setAppliedWeight(glyph, roundedTarget);
    return false;
  }

  const step = Math.max(10, Math.abs(difference) * weightEase);
  setAppliedWeight(glyph, currentWeight + Math.sign(difference) * Math.min(Math.abs(difference), step));
  return Math.abs(roundedTarget - Number(glyph.dataset.currentWeight)) >= 10;
}

function easeOpposedWeights(grayGlyph, topGlyph, targetTopWeight, allowBlack) {
  if (!allowBlack) targetTopWeight = Math.min(890, targetTopWeight);
  let currentTopWeight = Number(topGlyph.dataset.currentWeight);

  if (!allowBlack && currentTopWeight >= 900) {
    currentTopWeight = 890;
    setAppliedWeight(topGlyph, 890);
    setAppliedWeight(grayGlyph, 110);
  }

  const roundedTarget = Math.round(targetTopWeight / 10) * 10;
  const difference = roundedTarget - currentTopWeight;
  const step = Math.max(10, Math.abs(difference) * weightEase);
  const nextTopWeight = Math.abs(difference) < 16
    ? roundedTarget
    : currentTopWeight + Math.sign(difference) * Math.min(Math.abs(difference), step);
  const roundedTopWeight = Math.round(nextTopWeight / 10) * 10;
  setAppliedWeight(topGlyph, roundedTopWeight);
  setAppliedWeight(grayGlyph, 1000 - roundedTopWeight);
  return Math.abs(roundedTarget - roundedTopWeight) >= 10;
}

let initialBlackCount = 0;
weightPairs.forEach((pair) => {
  const grayGlyph = pair[1];
  const topGlyph = pair[3];
  if (!grayGlyph || !topGlyph || Number(topGlyph.dataset.currentWeight) < 900) return;

  if (initialBlackCount < maxBlackGlyphsOnTopLayer) {
    initialBlackCount += 1;
    return;
  }

  setAppliedWeight(topGlyph, 890);
  setAppliedWeight(grayGlyph, 110);
});

function updateWeights(timestamp) {
  if (timestamp - lastFrame < frameInterval) {
    animationFrame = requestAnimationFrame(updateWeights);
    return;
  }
  lastFrame = timestamp;

  pointerX += (targetPointerX - pointerX) * 0.3;
  pointerY += (targetPointerY - pointerY) * 0.3;
  pointerSpeed += (targetPointerSpeed - pointerSpeed) * 0.45;
  const directionDifference = Math.atan2(
    Math.sin(targetPointerDirection - pointerDirection),
    Math.cos(targetPointerDirection - pointerDirection),
  );
  pointerDirection += directionDifference * 0.3;
  targetPointerSpeed *= 0.72;
  if (targetPointerSpeed < 0.015) targetPointerSpeed = 0;

  const topBlackCandidates = [];
  let hasPendingWeights = false;

  weightPairs.forEach((pair) => {
    const grayGlyph = pair[1];
    const topGlyph = pair[3];
    if (!grayGlyph || !topGlyph) return;

    const rawWeight = getMovementWeight(grayGlyph);
    // Keep most of the top layer in the light-to-medium range; only the
    // strongest pointer interactions are promoted to Black below.
    const baseWeight = 100 + (rawWeight - 300);
    const influence = Math.max(getPointerInfluence(grayGlyph), getPointerInfluence(topGlyph));
    const topWeight = baseWeight + (900 - baseWeight) * influence;
    topBlackCandidates.push({ grayGlyph, topGlyph, topWeight });
  });

  topBlackCandidates.sort((a, b) => b.topWeight - a.topWeight);
  const blackTopGlyphs = new Set(
    topBlackCandidates
      .filter((candidate) => candidate.topWeight >= 870)
      .slice(0, maxBlackGlyphsOnTopLayer)
      .map((candidate) => candidate.topGlyph),
  );
  const pairedGlyphs = new Set();

  topBlackCandidates.forEach(({ grayGlyph, topGlyph, topWeight }) => {
    const canBeBlack = blackTopGlyphs.has(topGlyph);
    const visibleTopWeight = canBeBlack ? 900 : Math.min(890, Math.round(topWeight / 10) * 10);
    hasPendingWeights = easeOpposedWeights(grayGlyph, topGlyph, visibleTopWeight, canBeBlack) || hasPendingWeights;
    pairedGlyphs.add(grayGlyph);
    pairedGlyphs.add(topGlyph);
  });

  layers.forEach((glyph) => {
    if (pairedGlyphs.has(glyph)) return;
    const baseWeight = getMovementWeight(glyph);
    const influence = getPointerInfluence(glyph);
    hasPendingWeights = easeSingleWeight(glyph, baseWeight + (900 - baseWeight) * influence) || hasPendingWeights;
  });

  const pointerSettled = Math.hypot(targetPointerX - pointerX, targetPointerY - pointerY) < 0.5 && pointerSpeed < 0.015;
  if (pointerSettled && !hasPendingWeights) {
    animationFrame = 0;
    lastFrame = 0;
    return;
  }

  animationFrame = requestAnimationFrame(updateWeights);
}

hero.addEventListener("pointermove", setPointerPosition, { passive: true });
hero.addEventListener("pointerdown", setPointerPosition, { passive: true });

const revealElements = document.querySelectorAll("[data-reveal]");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !reducedMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      entry.target.classList.remove("reveal-pending");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15 });

  revealElements.forEach((element) => {
    element.classList.add("reveal-pending");
    revealObserver.observe(element);
  });
} else {
  revealElements.forEach((element) => element.classList.add("is-revealed"));
}

const participants = [
  { origin: "IT", name: "Andrea Faraguna" },
  { origin: "AU", name: "Anthony Gill" },
  { origin: "TH / JP", name: "Bangkok Tokyo" },
  { origin: "CL", name: "Cecilia Puga e Paula Velasco" },
  { origin: "NO / DE", name: "Dyvik Kahlen" },
  { origin: "PT", name: "fala" },
  { origin: "IE", name: "fuinneamh workshop" },
  { origin: "LT / PT", name: "urbaite" },
  { origin: "BR", name: "Gustavo Utrabo" },
  { origin: "FR", name: "Jean Benoit" },
  { origin: "ES / IT", name: "Lanza" },
  { origin: "IT", name: "Sofia Albrigo / heavy industries" },
  { origin: "JP", name: "Suzuko Yamada" },
  { origin: "ES", name: "Takk" },
  { origin: "RS", name: "ten studio" },
  { origin: "BE", name: "Theo de Meyer" },
];

const participantList = document.querySelector(".participant-list");
const participantVisual = document.querySelector(".participant-visual");

function showParticipant(row) {
  participantList.querySelectorAll(".is-active").forEach((activeRow) => activeRow.classList.remove("is-active"));
  row.classList.add("is-active");
  participantList.classList.add("is-hovering");
  participantVisual.classList.add("is-visible");
}

participants.forEach(({ origin, name }) => {
  const row = document.createElement("li");
  row.className = "participant-row";

  const country = document.createElement("span");
  country.className = "participant-origin";
  country.textContent = origin;

  const trigger = document.createElement("button");
  trigger.className = "participant-trigger";
  trigger.type = "button";
  trigger.textContent = name;

  const year = document.createElement("span");
  year.className = "participant-year";
  year.textContent = "0000 (ano de nascimento)";

  row.append(country, trigger, year);
  participantList.append(row);

  trigger.addEventListener("pointerenter", () => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    showParticipant(row);
  });

  trigger.addEventListener("focus", () => showParticipant(row));
});

function clearParticipantHighlight() {
  participantList.classList.remove("is-hovering");
  participantVisual.classList.remove("is-visible");
  participantList.querySelectorAll(".is-active").forEach((row) => row.classList.remove("is-active"));
}

participantList.addEventListener("pointerleave", clearParticipantHighlight);
participantList.addEventListener("focusout", (event) => {
  if (!participantList.contains(event.relatedTarget)) clearParticipantHighlight();
});
