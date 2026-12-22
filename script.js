const hero = document.querySelector(".hero");
const titleLines = document.querySelectorAll(".title-line");
const layers = [];
const layerColors = ["#000000", "#F0F0F0", "#DEDEDE", "#000000"];
const initialPattern = [300, 400, 300, 900, 500, 300, 700, 900];

function createLayers(line) {
  const text = line.dataset.text;

  layerColors.forEach((color, layerIndex) => {
    const layer = document.createElement("span");
    layer.className = "title-layer";
    layer.style.setProperty("--layer-color", color);
    layer.dataset.index = String(layerIndex);

    Array.from(text).forEach((character, characterIndex) => {
      if (character === " ") {
        layer.append(document.createTextNode(" "));
        return;
      }

      const glyph = document.createElement("span");
      const patternIndex = (characterIndex + layerIndex * 2) % initialPattern.length;
      const initialWeight = initialPattern[patternIndex];
      glyph.className = "title-glyph";
      glyph.textContent = character;
      glyph.dataset.phase = String(characterIndex + layerIndex * 8);
      glyph.style.setProperty("--glyph-weight", initialWeight);
      layer.append(glyph);
      layers.push(glyph);
    });

    line.append(layer);
  });
}

titleLines.forEach(createLayers);

let pointerX = 0.5;
let pointerY = 0.5;
let targetX = 0.5;
let targetY = 0.5;
let animationFrame = 0;

function setPointerPosition(event) {
  const bounds = hero.getBoundingClientRect();
  targetX = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
  targetY = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
  if (!animationFrame) animationFrame = requestAnimationFrame(updateWeights);
}

function updateWeights() {
  pointerX += (targetX - pointerX) * 0.14;
  pointerY += (targetY - pointerY) * 0.14;

  layers.forEach((glyph) => {
    const phase = Number(glyph.dataset.phase) * 0.47;
    const horizontalWave = Math.sin(pointerX * 4.7 + pointerY * 2.4 + phase);
    const verticalWave = Math.cos(pointerY * 5.2 - pointerX * 2.7 + phase * 0.72);
    const normalizedWeight = (horizontalWave * 0.72 + verticalWave * 0.28 + 1) / 2;
    const weight = Math.round((300 + normalizedWeight * 600) / 10) * 10;
    glyph.style.setProperty("--glyph-weight", weight);
  });

  const settled = Math.abs(targetX - pointerX) + Math.abs(targetY - pointerY) < 0.002;
  if (settled) {
    animationFrame = 0;
    return;
  }

  animationFrame = requestAnimationFrame(updateWeights);
}

hero.addEventListener("pointermove", setPointerPosition, { passive: true });
hero.addEventListener("pointerdown", setPointerPosition, { passive: true });

hero.addEventListener("pointerleave", () => {
  targetX = 0.5;
  targetY = 0.5;
  if (!animationFrame) animationFrame = requestAnimationFrame(updateWeights);
});

updateWeights();
