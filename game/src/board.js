// Letterfall — the board. Pure logic, no DOM: a 6x6 grid of letter tiles, path
// selection, word scoring, gravity refill and the cascade scan that clears words
// the falling tiles complete on their own. Node can import this file directly,
// which is how the logic test exercises it.
import { GRID, MIN_WORD, MAX_WORD, MAX_CASCADE_PASSES, LETTER_VALUES, lengthBonus, streakMultiplier } from './config.js';
import { LETTER_BAG, isWord } from './words.js';

export function makeTile(letter, id) {
  return { letter, id };
}

// A fresh board: every cell holds a tile dealt from the weighted bag.
export function createBoard(random) {
  const cells = [];
  let nextId = 1;
  for (let row = 0; row < GRID; row++) {
    const line = [];
    for (let col = 0; col < GRID; col++) {
      line.push(makeTile(random.pick(LETTER_BAG), nextId++));
    }
    cells.push(line);
  }
  return { cells, nextId };
}

export function boardWord(board, path) {
  return path.map(({ row, col }) => board.cells[row][col].letter).join('');
}

function inGrid(row, col) {
  return row >= 0 && row < GRID && col >= 0 && col < GRID;
}

function adjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1
    && !(a.row === b.row && a.col === b.col);
}

// Extend a path with a cell: only an adjacent, not-yet-used cell joins. Tapping
// the second-to-last cell steps back one tile, so a slip of the finger undoes.
export function extendPath(path, cell) {
  if (!inGrid(cell.row, cell.col)) return path;
  const at = path.findIndex((p) => p.row === cell.row && p.col === cell.col);
  if (at !== -1 && at === path.length - 2) return path.slice(0, -1);
  if (at !== -1) return path;
  if (path.length === 0) return [cell];
  if (path.length >= MAX_WORD) return path;
  if (!adjacent(path[path.length - 1], cell)) return path;
  return [...path, cell];
}

export function scoreWord(word, streak) {
  const face = [...word].reduce((sum, ch) => sum + (LETTER_VALUES[ch] ?? 1), 0);
  const total = face + lengthBonus(word.length);
  return Math.round(total * streakMultiplier(streak));
}

// Remove the path's tiles, let the tiles above fall, deal fresh letters in from
// the top. Returns the new board and, for the renderer, which cells moved where.
export function clearPath(board, path, random) {
  const removed = new Set(path.map(({ row, col }) => `${row},${col}`));
  const moves = [];
  for (let col = 0; col < GRID; col++) {
    let write = GRID - 1;
    for (let row = GRID - 1; row >= 0; row--) {
      if (!removed.has(`${row},${col}`)) {
        if (write !== row) {
          board.cells[write][col] = board.cells[row][col];
          moves.push({ from: { row, col }, to: { row: write, col } });
        }
        write--;
      }
    }
    for (let row = write; row >= 0; row--) {
      board.cells[row][col] = makeTile(random.pick(LETTER_BAG), board.nextId++);
      moves.push({ from: null, to: { row, col } });
    }
  }
  return moves;
}

// Find one dictionary word sitting in a row or a column as a contiguous run.
// Prefers the longest run; ties go to the earliest row, then column, then left.
export function findCascade(board) {
  let best = null;
  const consider = (word, cells) => {
    if (word.length < MIN_WORD || !isWord(word)) return;
    if (!best || word.length > best.word.length) best = { word, cells };
  };
  for (let row = 0; row < GRID; row++) {
    const line = board.cells[row].map((t) => t.letter).join('');
    scanLine(line, (start, len) => consider(line.slice(start, start + len),
      Array.from({ length: len }, (_, i) => ({ row, col: start + i }))));
  }
  for (let col = 0; col < GRID; col++) {
    const line = board.cells.map((r) => r[col].letter).join('');
    scanLine(line, (start, len) => consider(line.slice(start, start + len),
      Array.from({ length: len }, (_, i) => ({ row: start + i, col }))));
  }
  return best;
}

// Every contiguous substring of length MIN_WORD..MAX_WORD, longest first.
function scanLine(line, emit) {
  for (let len = Math.min(MAX_WORD, line.length); len >= MIN_WORD; len--) {
    for (let start = 0; start + len <= line.length; start++) {
      emit(start, len);
    }
  }
}

// Run cascade passes after a submit: each pass clears one found word at double
// points, refills, and scans again. Returns the cleared words and their points.
export function runCascades(board, random) {
  const found = [];
  for (let pass = 0; pass < MAX_CASCADE_PASSES; pass++) {
    const hit = findCascade(board);
    if (!hit) break;
    const points = scoreWord(hit.word, 0) * 2;
    clearPath(board, hit.cells, random);
    found.push({ word: hit.word, cells: hit.cells, points });
  }
  return found;
}

// Any playable word on the board at all? A quick scan so the game can tell the
// player the board is dead (it never is for long: every refill deals fresh tiles).
export function anyWordOnBoard(board) {
  return findCascade(board) !== null;
}
