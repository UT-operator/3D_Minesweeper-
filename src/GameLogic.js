export const DEFAULT_SIZE = 5;
export const DEFAULT_MINE_COUNT = 15;

/** 면이 맞닿은 6방향만 (대각선 제외) */
const NEIGHBOR_OFFSETS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export const CellState = {
  HIDDEN: 0,
  REVEALED: 1,
  FLAGGED: 2,
  MINE: 3,
};

export class GameLogic {
  constructor(size = DEFAULT_SIZE, mineCount = DEFAULT_MINE_COUNT) {
    this.init(size, mineCount);
  }

  init(size, mineCount) {
    this.size = size;
    this.totalCells = size * size * size;
    this.mineCount = Math.min(
      Math.max(1, mineCount),
      this.totalCells - 1
    );

    this.isFirstClick = true;
    this.minesPlaced = false;
    this.gameOver = false;
    this.gameWon = false;
    this.flagCount = 0;
    this.revealedCount = 0;
    this.cells = this.createEmptyGrid();
  }

  createEmptyGrid() {
    return Array.from({ length: this.totalCells }, () => ({
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      neighborCount: 0,
    }));
  }

  coordToIndex(x, y, z) {
    return x + y * this.size + z * this.size * this.size;
  }

  indexToCoord(index) {
    return {
      x: index % this.size,
      y: Math.floor(index / this.size) % this.size,
      z: Math.floor(index / (this.size * this.size)),
    };
  }

  isInBounds(x, y, z) {
    return (
      x >= 0 &&
      x < this.size &&
      y >= 0 &&
      y < this.size &&
      z >= 0 &&
      z < this.size
    );
  }

  getCell(x, y, z) {
    if (!this.isInBounds(x, y, z)) return null;
    return this.cells[this.coordToIndex(x, y, z)];
  }

  getNeighborIndices(x, y, z) {
    const indices = [];
    for (const [dx, dy, dz] of NEIGHBOR_OFFSETS) {
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (this.isInBounds(nx, ny, nz)) {
        indices.push(this.coordToIndex(nx, ny, nz));
      }
    }
    return indices;
  }

  buildSafeZone(safeIndex) {
    const safe = this.indexToCoord(safeIndex);
    const zone = new Set([safeIndex]);
    for (const [dx, dy, dz] of NEIGHBOR_OFFSETS) {
      const nx = safe.x + dx;
      const ny = safe.y + dy;
      const nz = safe.z + dz;
      if (this.isInBounds(nx, ny, nz)) {
        zone.add(this.coordToIndex(nx, ny, nz));
      }
    }
    return zone;
  }

  placeMines(safeIndex) {
    const safeZone = this.buildSafeZone(safeIndex);
    const candidates = [];

    for (let z = 0; z < this.size; z++) {
      for (let y = 0; y < this.size; y++) {
        for (let x = 0; x < this.size; x++) {
          const index = this.coordToIndex(x, y, z);
          if (!safeZone.has(index)) {
            candidates.push(index);
          }
        }
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const mineTotal = Math.min(this.mineCount, candidates.length);
    for (let i = 0; i < mineTotal; i++) {
      this.cells[candidates[i]].isMine = true;
    }

    this.computeNeighborCounts();
    this.minesPlaced = true;
  }

  computeNeighborCounts() {
    for (let z = 0; z < this.size; z++) {
      for (let y = 0; y < this.size; y++) {
        for (let x = 0; x < this.size; x++) {
          const cell = this.getCell(x, y, z);
          if (cell.isMine) {
            cell.neighborCount = -1;
            continue;
          }
          cell.neighborCount = this.countNeighborMines(x, y, z);
        }
      }
    }
  }

  countNeighborMines(x, y, z) {
    let count = 0;
    for (const [dx, dy, dz] of NEIGHBOR_OFFSETS) {
      const neighbor = this.getCell(x + dx, y + dy, z + dz);
      if (neighbor?.isMine) count++;
    }
    return count;
  }

  countAdjacentFlags(x, y, z) {
    let count = 0;
    for (const index of this.getNeighborIndices(x, y, z)) {
      if (this.cells[index].isFlagged) count++;
    }
    return count;
  }

  toggleFlag(index) {
    if (this.gameOver || this.gameWon) return false;

    const cell = this.cells[index];
    if (cell.isRevealed) return false;

    cell.isFlagged = !cell.isFlagged;
    this.flagCount += cell.isFlagged ? 1 : -1;
    return true;
  }

  reveal(index) {
    if (this.gameOver || this.gameWon) return { changed: [], hitMine: false };

    const cell = this.cells[index];
    if (cell.isFlagged || cell.isRevealed) {
      return { changed: [], hitMine: false };
    }

    if (this.isFirstClick) {
      this.placeMines(index);
      this.isFirstClick = false;
    }

    if (cell.isMine) {
      cell.isRevealed = true;
      this.gameOver = true;
      this.revealAllMines();
      return { changed: this.getAllIndices(), hitMine: true };
    }

    const changed = this.floodReveal(index);
    this.checkWin();
    return { changed, hitMine: false };
  }

  quickOpen(x, y, z) {
    if (this.gameOver || this.gameWon) {
      return { changed: [], hitMine: false };
    }

    const cell = this.getCell(x, y, z);
    if (!cell || !cell.isRevealed || cell.isMine || cell.neighborCount <= 0) {
      return { changed: [], hitMine: false };
    }

    const flagCount = this.countAdjacentFlags(x, y, z);
    if (flagCount !== cell.neighborCount) {
      return { changed: [], hitMine: false };
    }

    const changed = [];
    let hitMine = false;

    for (const neighborIndex of this.getNeighborIndices(x, y, z)) {
      const neighbor = this.cells[neighborIndex];
      if (neighbor.isRevealed || neighbor.isFlagged) continue;

      if (neighbor.isMine) {
        neighbor.isRevealed = true;
        hitMine = true;
        changed.push(neighborIndex);
        continue;
      }

      if (neighbor.neighborCount === 0) {
        changed.push(...this.floodReveal(neighborIndex));
      } else {
        neighbor.isRevealed = true;
        this.revealedCount++;
        changed.push(neighborIndex);
      }
    }

    if (hitMine) {
      this.gameOver = true;
      this.revealAllMines();
      return { changed: this.getAllIndices(), hitMine: true };
    }

    this.checkWin();
    return { changed, hitMine: false };
  }

  quickOpenAt(index) {
    const { x, y, z } = this.indexToCoord(index);
    return this.quickOpen(x, y, z);
  }

  floodReveal(startIndex) {
    const changed = [];
    const queue = [startIndex];
    const visited = new Uint8Array(this.totalCells);

    while (queue.length > 0) {
      const index = queue.shift();
      if (visited[index]) continue;
      visited[index] = 1;

      const cell = this.cells[index];
      if (cell.isFlagged || cell.isRevealed || cell.isMine) continue;

      cell.isRevealed = true;
      this.revealedCount++;
      changed.push(index);

      if (cell.neighborCount !== 0) continue;

      const { x, y, z } = this.indexToCoord(index);
      for (const [dx, dy, dz] of NEIGHBOR_OFFSETS) {
        const nx = x + dx;
        const ny = y + dy;
        const nz = z + dz;
        if (!this.isInBounds(nx, ny, nz)) continue;
        const neighborIndex = this.coordToIndex(nx, ny, nz);
        if (!visited[neighborIndex]) {
          queue.push(neighborIndex);
        }
      }
    }

    return changed;
  }

  revealAllMines() {
    for (let i = 0; i < this.totalCells; i++) {
      if (this.cells[i].isMine) {
        this.cells[i].isRevealed = true;
      }
    }
  }

  checkWin() {
    if (this.revealedCount === this.totalCells - this.mineCount) {
      this.gameWon = true;
    }
  }

  getAllIndices() {
    return Array.from({ length: this.totalCells }, (_, i) => i);
  }

  getCellState(index) {
    const cell = this.cells[index];
    if (cell.isRevealed) {
      return cell.isMine ? CellState.MINE : CellState.REVEALED;
    }
    if (cell.isFlagged) return CellState.FLAGGED;
    return CellState.HIDDEN;
  }

  reset() {
    this.init(this.size, this.mineCount);
  }
}
