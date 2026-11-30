const CELL = 16;
const REPEAT_MS = 140;
const WALKABLE = new Set(["R", "G"]);
const DIRECTIONS = ["down", "left", "right", "up"];
const KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

const canvas = document.querySelector("#map");
const context = canvas.getContext("2d");
const readout = document.querySelector("#readout");

const state = {
  grid: [],
  cell: [0, 0],
  direction: "down",
  frame: 0,
  walkable: 0,
};

const images = { map: null, sprites: null };
const held = new Map();

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`immagine non caricata: ${source}`));
    image.src = source;
  });
}

function codeAt(x, y) {
  const row = state.grid[y];
  return row ? row[x] : undefined;
}

function updateReadout() {
  const names = { down: "giù", left: "sinistra", right: "destra", up: "su" };
  readout.textContent =
    `cella ${state.cell[0]},${state.cell[1]} · direzione ${names[state.direction]}` +
    ` · ${state.walkable} celle camminabili`;
}

function tryStep(dx, dy) {
  const direction = dx === 1 ? "right" : dx === -1 ? "left" : dy === 1 ? "down" : "up";
  state.direction = direction;
  const next = [state.cell[0] + dx, state.cell[1] + dy];
  if (!WALKABLE.has(codeAt(next[0], next[1]))) {
    state.frame = 0;
    updateReadout();
    return false;
  }
  state.cell = next;
  state.frame = 1 - state.frame;
  updateReadout();
  return true;
}

function draw() {
  context.imageSmoothingEnabled = false;
  context.drawImage(images.map, 0, 0, canvas.width, canvas.height);

  const [x, y] = state.cell;
  context.strokeStyle = "#d9ff43";
  context.lineWidth = 2;
  context.strokeRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);

  const frame = DIRECTIONS.indexOf(state.direction) * 2 + state.frame;
  context.drawImage(
    images.sprites,
    frame * CELL, 0, CELL, CELL,
    x * CELL, y * CELL, CELL, CELL,
  );
}

function loop(now) {
  for (const [key, move] of held) {
    if (now - move.last >= REPEAT_MS) {
      move.last = now;
      tryStep(move.dx, move.dy);
    }
  }
  draw();
  requestAnimationFrame(loop);
}

function press(event) {
  const step = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
  if (!step) {
    return;
  }
  event.preventDefault();
  if (held.has(event.key)) {
    return;
  }
  const move = { dx: step[0], dy: step[1], last: performance.now() };
  held.set(event.key, move);
  tryStep(move.dx, move.dy);
}

function release(event) {
  held.delete(event.key);
}

async function boot() {
  try {
    const response = await fetch("../godot/generated/palata-grid.json");
    if (!response.ok) {
      throw new Error(`griglia non caricata: ${response.status}`);
    }
    const data = await response.json();
    state.grid = data.grid;
    state.walkable = data.grid.join("").split("").filter((code) => WALKABLE.has(code)).length;
    state.cell = data.start ? [...data.start.cell] : [0, 0];

    [images.map, images.sprites] = await Promise.all([
      loadImage("../godot/generated/palata-map.png"),
      loadImage("../godot/generated/palata-characters.png"),
    ]);

    canvas.width = data.grid_width * CELL;
    canvas.height = data.grid_height * CELL;

    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", () => held.clear());

    updateReadout();
    draw();
    requestAnimationFrame(loop);
  } catch (error) {
    readout.textContent = `errore: ${error.message}`;
    console.error(error);
  }
}

boot();
