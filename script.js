const hero = document.querySelector(".hero");
const titleLines = document.querySelectorAll(".title-line");
const layers = [];
const weightStops = [300, 450, 600, 750, 900];
const layerColors = ["#000000", "#f0f0f0", "#000000", "#f0f0f0", "#000000"];

function createLayers(line) {
  const text = line.dataset.text;

  weightStops.forEach((weight, index) => {
    const layer = document.createElement("span");
    layer.className = "title-layer";
    layer.textContent = text;
    layer.dataset.index = String(index);
    layer.style.setProperty("--layer-color", layerColors[index]);
    layer.style.setProperty("--layer-weight", weight);
    line.append(layer);
    layers.push(layer);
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

  layers.forEach((layer) => {
    const index = Number(layer.dataset.index);
    const phase = index * 1.15;
    const horizontalWave = Math.sin(pointerX * 4.7 + pointerY * 2.4 + phase);
    const verticalWave = Math.cos(pointerY * 5.2 - pointerX * 2.7 + phase * 0.72);
    const normalizedWeight = (horizontalWave * 0.72 + verticalWave * 0.28 + 1) / 2;
    const weight = Math.round((300 + normalizedWeight * 600) / 10) * 10;
    layer.style.setProperty("--layer-weight", weight);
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
