const hero = document.querySelector(".hero");
const titleLines = document.querySelectorAll(".title-line");
const glyphs = [];

function addText(line, text, style) {
  [...text].forEach((character) => {
    const glyph = document.createElement("span");
    const isSpace = character === " ";

    glyph.className = `glyph ${style}${isSpace ? " space" : ""}`;
    glyph.textContent = isSpace ? "\u00a0" : character;
    glyph.dataset.seed = String(glyphs.length);
    glyph.dataset.base = String(350 + ((glyphs.length * 67) % 6) * 100);
    line.append(glyph);
    glyphs.push(glyph);
  });
}

titleLines.forEach((line) => {
  const outlineText = line.dataset.outline || "";
  const fillText = line.dataset.fill || "";
  addText(line, outlineText, "outline");
  addText(line, fillText, "fill");
});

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

  glyphs.forEach((glyph, index) => {
    const base = Number(glyph.dataset.base);
    const phase = index * 0.47;
    const movement = Math.sin(pointerX * 5.2 + pointerY * 3.1 + phase) * 230;
    const counterMovement = Math.cos(pointerY * 6.1 - pointerX * 2.7 + phase * 0.63) * 105;
    const weight = Math.round(Math.min(900, Math.max(200, base + movement + counterMovement)) / 10) * 10;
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
