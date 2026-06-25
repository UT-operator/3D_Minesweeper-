import { GameLogic, DEFAULT_SIZE, DEFAULT_MINE_COUNT } from './GameLogic.js';
import { Renderer } from './Renderer.js';
import { InputHandler } from './InputHandler.js';

const canvas = document.getElementById('canvas');
const statusEl = document.getElementById('status');
const mineStatEl = document.getElementById('mine-stat');
const flagCountEl = document.getElementById('flag-count');
const resetBtn = document.getElementById('reset-btn');
const gridSizeInput = document.getElementById('grid-size');
const mineCountInput = document.getElementById('mine-count');
const sliceXInput = document.getElementById('slice-x');
const sliceYInput = document.getElementById('slice-y');
const sliceZInput = document.getElementById('slice-z');
const sliceXVal = document.getElementById('slice-x-val');
const sliceYVal = document.getElementById('slice-y-val');
const sliceZVal = document.getElementById('slice-z-val');

const STATUS_PLAYING =
  '탭/좌클릭: 열기 · 길게누르기/우클릭: 깃발 · 열린칸 우클릭/더블탭: 퀵오픈 · Q/W·A/S·Z/X 분해';

const game = new GameLogic(DEFAULT_SIZE, DEFAULT_MINE_COUNT);
const renderer = new Renderer(canvas, DEFAULT_SIZE);

function applyGameResult(result) {
  if (result.changed.length > 0) {
    renderer.updateInstances(
      result.hitMine ? game.getAllIndices() : result.changed,
      (i) => game.getCellState(i),
      (i) => game.cells[i].neighborCount
    );
  }
  updateHud();
}

function updateFlagVisual(index) {
  renderer.updateInstance(
    index,
    game.getCellState(index),
    game.cells[index].neighborCount
  );
  renderer.cubeMesh.instanceMatrix.needsUpdate = true;
  if (renderer.edgeMesh) {
    renderer.edgeMesh.instanceMatrix.needsUpdate = true;
  }
  if (renderer.cubeMesh.instanceColor) {
    renderer.cubeMesh.instanceColor.needsUpdate = true;
  }
}

const input = new InputHandler(canvas, renderer.cubeMesh, {
  getCamera: () => renderer.camera,
  isRevealed: (index) => {
    const cell = game.cells[index];
    return cell.isRevealed && !cell.isMine;
  },
  onLeftClick: (index) => {
    applyGameResult(game.reveal(index));
  },
  onRightClick: (index) => {
    if (game.toggleFlag(index)) {
      updateFlagVisual(index);
      updateHud();
    }
  },
  onQuickOpen: (index) => {
    applyGameResult(game.quickOpenAt(index));
  },
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function readSettings() {
  const size = clamp(parseInt(gridSizeInput.value, 10) || DEFAULT_SIZE, 3, 10);
  const totalCells = size ** 3;
  const maxMines = totalCells - 1;
  const mineCount = clamp(
    parseInt(mineCountInput.value, 10) || DEFAULT_MINE_COUNT,
    1,
    maxMines
  );

  gridSizeInput.value = size;
  mineCountInput.value = mineCount;
  mineCountInput.max = maxMines;

  return { size, mineCount };
}

function updateSliceSliderLimits(size) {
  const max = size - 1;
  const sliders = [sliceXInput, sliceYInput, sliceZInput];

  for (const slider of sliders) {
    slider.min = '-1';
    slider.max = String(max);
    slider.value = String(clamp(parseInt(slider.value, 10), -1, max));
  }
}

function syncSliceSliders() {
  const { sliceX, sliceY, sliceZ } = renderer.getSliceValues();

  sliceXInput.value = String(sliceX);
  sliceYInput.value = String(sliceY);
  sliceZInput.value = String(sliceZ);
  sliceXVal.textContent = String(sliceX);
  sliceYVal.textContent = String(sliceY);
  sliceZVal.textContent = String(sliceZ);
}

function applySliceFromSliders() {
  renderer.setSlice('x', parseInt(sliceXInput.value, 10));
  renderer.setSlice('y', parseInt(sliceYInput.value, 10));
  renderer.setSlice('z', parseInt(sliceZInput.value, 10));
  syncSliceSliders();
  renderer.updateSlicing(
    (i) => game.getCellState(i),
    (i) => game.cells[i].neighborCount
  );
}

function updateHud() {
  mineStatEl.textContent = `지뢰: ${game.mineCount}`;
  flagCountEl.textContent = `깃발: ${game.flagCount}`;

  if (game.gameWon) {
    statusEl.textContent = '승리! 모든 안전한 큐브를 열었습니다.';
    statusEl.style.color = '#1a7f37';
  } else if (game.gameOver) {
    statusEl.textContent = '게임 오버! 지뢰를 밟았습니다.';
    statusEl.style.color = '#cf222e';
  } else {
    statusEl.textContent = STATUS_PLAYING;
    statusEl.style.color = '#57606a';
  }
}

function refreshBoard() {
  renderer.updateSlicing(
    (i) => game.getCellState(i),
    (i) => game.cells[i].neighborCount
  );
}

function handleSliceKey(event) {
  if (event.repeat) return;

  const key = event.key.toLowerCase();
  let changed = false;

  switch (key) {
    case 'q':
      renderer.peelSlice('x');
      changed = true;
      break;
    case 'w':
      renderer.restoreSlice('x');
      changed = true;
      break;
    case 'a':
      renderer.peelSlice('y');
      changed = true;
      break;
    case 's':
      renderer.restoreSlice('y');
      changed = true;
      break;
    case 'z':
      renderer.peelSlice('z');
      changed = true;
      break;
    case 'x':
      renderer.restoreSlice('z');
      changed = true;
      break;
    default:
      break;
  }

  if (changed) {
    event.preventDefault();
    syncSliceSliders();
    refreshBoard();
  }
}

function resetGame() {
  const { size, mineCount } = readSettings();

  game.init(size, mineCount);
  renderer.rebuild(size);
  input.setCubeMesh(renderer.cubeMesh);

  updateSliceSliderLimits(size);
  syncSliceSliders();
  updateHud();
}

gridSizeInput.addEventListener('change', () => {
  const size = clamp(parseInt(gridSizeInput.value, 10) || DEFAULT_SIZE, 3, 10);
  gridSizeInput.value = size;
  const maxMines = size ** 3 - 1;
  mineCountInput.max = maxMines;
  if (parseInt(mineCountInput.value, 10) > maxMines) {
    mineCountInput.value = maxMines;
  }
  updateSliceSliderLimits(size);
});

for (const slider of [sliceXInput, sliceYInput, sliceZInput]) {
  slider.addEventListener('input', applySliceFromSliders);
}

window.addEventListener('keydown', handleSliceKey);
resetBtn.addEventListener('click', resetGame);

updateSliceSliderLimits(DEFAULT_SIZE);
mineCountInput.max = DEFAULT_SIZE ** 3 - 1;
syncSliceSliders();
updateHud();

function animate() {
  requestAnimationFrame(animate);
  renderer.render();
}
animate();
