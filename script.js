const hero = document.querySelector(".hero");
const titleLines = document.querySelectorAll(".title-line");
const layers = [];
const blackPairs = new Map();
const layerColors = ["#DEDEDE", "#000000", "#F0F0F0", "#000000"];
const initialPattern = [300, 400, 300, 900, 500, 300, 700, 900];
const frameInterval = 1000 / 30;

function getSeed(lineIndex, layerIndex, characterIndex, salt) {
  const seed = Math.sin((lineIndex + 1) * 12.9898 + (layerIndex + 1) * 78.233 + (characterIndex + 1) * 37.719 + salt * 19.19) * 43758.5453;
  return seed - Math.floor(seed);
}

function createLayers(line, lineIndex) {
  const text = line.dataset.text;

  layerColors.forEach((color, layerIndex) => {
    const layer = document.createElement("span");
    layer.className = "title-layer";
    layer.style.setProperty("--layer-color", color);

    Array.from(text).forEach((character, characterIndex) => {
      if (character === " ") {
        layer.append(document.createTextNode(" "));
        return;
      }

      const glyph = document.createElement("span");
      const phaseLayerIndex = layerIndex === 3 ? 1 : layerIndex;
      const patternIndex = (characterIndex + phaseLayerIndex * 2) % initialPattern.length;
      const pairedBaseWeight = initialPattern[patternIndex];
      const initialWeight = layerIndex === 3 ? 1200 - pairedBaseWeight : pairedBaseWeight;
      glyph.className = "title-glyph";
      glyph.textContent = character;
      glyph.dataset.lineIndex = String(lineIndex);
      glyph.dataset.characterIndex = String(characterIndex);
      glyph.dataset.layerIndex = String(layerIndex);
      glyph.dataset.phase = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 1) * Math.PI * 2);
      glyph.dataset.phaseTwo = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 2) * Math.PI * 2);
      glyph.dataset.phaseThree = String(getSeed(lineIndex, phaseLayerIndex, characterIndex, 3) * Math.PI * 2);
      glyph.dataset.speed = String(0.55 + getSeed(lineIndex, phaseLayerIndex, characterIndex, 4) * 1.5);
      glyph.dataset.currentWeight = String(initialWeight);
      glyph.style.setProperty("--glyph-weight", initialWeight);
      layer.append(glyph);
      layers.push(glyph);

      if (layerIndex === 1 || layerIndex === 3) {
        const pairKey = `${lineIndex}-${characterIndex}`;
        if (!blackPairs.has(pairKey)) blackPairs.set(pairKey, {});
        blackPairs.get(pairKey)[layerIndex] = glyph;
      }
    });

    line.append(layer);
  });
}

titleLines.forEach(createLayers);

let heroBounds = hero.getBoundingClientRect();
let pointerX = heroBounds.left + heroBounds.width / 2;
let pointerY = heroBounds.top + heroBounds.height / 2;
let animationFrame = 0;
let geometryFrame = 0;
let isActive = false;
let lastFrame = 0;

function cacheGlyphPositions() {
  heroBounds = hero.getBoundingClientRect();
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

function setPointerPosition(event) {
  pointerX = event.clientX;
  pointerY = event.clientY;
}

function getPointerInfluence(glyph) {
  const dx = pointerX - Number(glyph.dataset.centerX);
  const dy = pointerY - Number(glyph.dataset.centerY);
  const radius = Math.max(46, Math.min(115, heroBounds.width * 0.065));
  const proximity = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
  return proximity * proximity * (3 - 2 * proximity);
}

function getOscillatingWeight(glyph, time, pointerInfluence) {
  const phase = Number(glyph.dataset.phase);
  const phaseTwo = Number(glyph.dataset.phaseTwo);
  const phaseThree = Number(glyph.dataset.phaseThree);
  const speed = Number(glyph.dataset.speed);
  const firstWave = Math.sin(time * speed + phase + pointerInfluence * 0.48);
  const secondWave = Math.sin(time * (speed * 1.73 + 0.19) + phaseTwo - pointerInfluence * 0.9);
  const thirdWave = Math.cos(time * (speed * 0.47 + 0.15) + phaseThree * 1.4 + pointerInfluence * 0.35);
  const combinedWave = firstWave * 0.54 + secondWave * 0.31 + thirdWave * 0.15;
  const contrastWave = Math.sign(combinedWave) * Math.pow(Math.abs(combinedWave), 0.58);
  return 300 + ((contrastWave + 1) / 2) * 600;
}

function applyWeight(glyph, weight) {
  const roundedWeight = Math.round(weight / 10) * 10;
  const previousWeight = Number(glyph.dataset.currentWeight);

  if (Math.abs(roundedWeight - previousWeight) >= 20) {
    glyph.dataset.currentWeight = String(roundedWeight);
    glyph.style.setProperty("--glyph-weight", roundedWeight);
  }
}

function animateWeights(timestamp) {
  if (!isActive) {
    animationFrame = 0;
    return;
  }

  if (timestamp - lastFrame < frameInterval) {
    animationFrame = requestAnimationFrame(animateWeights);
    return;
  }
  lastFrame = timestamp;

  const time = timestamp / 1000;
  const pointerInfluence = (pointerX - heroBounds.left) / heroBounds.width * 5.2 - (pointerY - heroBounds.top) / heroBounds.height * 4.1;
  const pairedGlyphs = new Set();

  blackPairs.forEach((pair) => {
    const lowerBlack = pair[1];
    const upperBlack = pair[3];
    if (!lowerBlack || !upperBlack) return;

    const oscillatingWeight = getOscillatingWeight(lowerBlack, time, pointerInfluence);
    const influence = Math.max(getPointerInfluence(lowerBlack), getPointerInfluence(upperBlack));
    const lowerWeight = oscillatingWeight + (900 - oscillatingWeight) * influence;
    const upperWeight = 1200 - lowerWeight;

    applyWeight(lowerBlack, lowerWeight);
    applyWeight(upperBlack, upperWeight);
    pairedGlyphs.add(lowerBlack);
    pairedGlyphs.add(upperBlack);
  });

  layers.forEach((glyph) => {
    if (pairedGlyphs.has(glyph)) return;
    const oscillatingWeight = getOscillatingWeight(glyph, time, pointerInfluence);
    const influence = getPointerInfluence(glyph);
    applyWeight(glyph, oscillatingWeight + (900 - oscillatingWeight) * influence);
  });

  animationFrame = requestAnimationFrame(animateWeights);
}

function startAnimation() {
  isActive = true;
  if (!animationFrame) animationFrame = requestAnimationFrame(animateWeights);
}

function stopAnimation() {
  isActive = false;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  lastFrame = 0;
}

hero.addEventListener("pointerenter", (event) => {
  setPointerPosition(event);
  if (event.pointerType !== "touch") startAnimation();
});

hero.addEventListener("pointermove", setPointerPosition, { passive: true });

hero.addEventListener("pointerdown", (event) => {
  setPointerPosition(event);
  startAnimation();
});

hero.addEventListener("pointerup", (event) => {
  if (event.pointerType === "touch") stopAnimation();
});

hero.addEventListener("pointercancel", stopAnimation);
hero.addEventListener("pointerleave", stopAnimation);
