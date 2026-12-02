// Letterfall — the renderer. One reconciliation per draw: tile divs are keyed by
// tile id, so when gravity moves a tile its div slides to its new cell; fresh
// tiles drop in from above; cleared tiles pop before they are removed. Screens
// (title, play, paused, over) are overlays the renderer shows and hides.
import { GRID, ROUND_SECONDS, MIN_WORD, LETTER_VALUES } from './config.js';
import { isWord } from './words.js';
import { scoreWord } from './board.js';

const TILE = 70;
const GAP = 8;

export function createRenderer(doc) {
  const $ = (id) => doc.getElementById(id);
  const grid = $('grid');
  const tiles = new Map();
  const dying = new Set();
  // The opening deal lands instantly: a drop-in animation would still be at
  // opacity 0 when a screenshot is taken, so only later refills slide in.
  let firstDraw = true;

  function tileDiv(tile) {
    const div = doc.createElement('div');
    div.className = 'tile';
    div.dataset.id = String(tile.id);
    const letter = doc.createElement('span');
    letter.className = 'letter';
    letter.textContent = tile.letter;
    const value = doc.createElement('span');
    value.className = 'value';
    value.textContent = String(LETTER_VALUES[tile.letter] ?? 1);
    div.append(letter, value);
    return div;
  }

  function place(div, row, col) {
    div.style.left = `${col * (TILE + GAP)}px`;
    div.style.top = `${row * (TILE + GAP)}px`;
  }

  function drawGrid(board, path, focus) {
    const onBoard = new Set();
    const selected = new Map(path.map((p, i) => [`${p.row},${p.col}`, i + 1]));
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const tile = board.cells[row][col];
        onBoard.add(tile.id);
        let div = tiles.get(tile.id);
        if (!div) {
          div = tileDiv(tile);
          tiles.set(tile.id, div);
          grid.appendChild(div);
          if (firstDraw) {
            place(div, row, col);
          } else {
            // Fresh tiles rain in from above the grid, sliding to their cell.
            place(div, -2, col);
            requestAnimationFrame(() => place(div, row, col));
          }
        } else {
          place(div, row, col);
        }
        const order = selected.get(`${row},${col}`);
        div.classList.toggle('selected', order !== undefined);
        div.classList.toggle('focused', focus !== undefined && focus.row === row && focus.col === col);
        div.dataset.order = order === undefined ? '' : String(order);
      }
    }
    for (const [id, div] of tiles) {
      if (onBoard.has(id) || dying.has(id)) continue;
      if (div.classList.contains('pop') || div.classList.contains('cascade-pop')) {
        dying.add(id);
        setTimeout(() => { div.remove(); tiles.delete(id); dying.delete(id); }, 220);
      } else {
        div.remove();
        tiles.delete(id);
      }
    }
  }

  function drawWordBar(state) {
    const word = state.pathWord;
    const bar = $('wordbar');
    const text = $('wordtext');
    const points = $('wordpoints');
    text.textContent = word || 'Drag across letters to spell a word';
    bar.classList.toggle('empty', word.length === 0);
    if (word.length >= MIN_WORD && isWord(word)) {
      bar.classList.add('valid');
      bar.classList.remove('invalid');
      points.textContent = `+${scoreWord(word, state.streak)} pts`;
    } else if (word.length >= MIN_WORD) {
      bar.classList.add('invalid');
      bar.classList.remove('valid');
      points.textContent = 'not a word';
    } else {
      bar.classList.remove('valid', 'invalid');
      points.textContent = word.length === 0 ? '' : `${word.length} letters`;
    }
    $('btn-submit').disabled = !(word.length >= MIN_WORD && isWord(word));
  }

  function drawHud(state) {
    $('score').textContent = String(state.score);
    $('best').textContent = String(state.best);
    const t = Math.max(0, Math.ceil(state.timeLeft));
    $('time').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('timebar').style.width = `${(state.timeLeft / ROUND_SECONDS) * 100}%`;
    $('timebar').classList.toggle('low', state.timeLeft <= 10);
    const mult = state.streak > 0 ? `x${(1 + Math.min(state.streak, 3) * 0.5).toFixed(1)}` : '—';
    $('streak').textContent = state.streak > 0 ? `${state.streak} in a row · ${mult}` : 'no streak';
    const banner = $('banner');
    banner.textContent = state.message.text;
    banner.className = `banner ${state.message.kind}`;
    const found = $('found');
    found.replaceChildren(...state.found.slice(-8).map((f) => {
      const chip = doc.createElement('span');
      chip.className = `chip${f.cascade ? ' cascade' : ''}`;
      chip.textContent = `${f.word} +${f.points}`;
      return chip;
    }));
  }

  function drawOverlays(state, screen) {
    $('overlay-title').classList.toggle('hidden', screen !== 'title');
    $('overlay-pause').classList.toggle('hidden', screen !== 'paused');
    const over = $('overlay-over');
    over.classList.toggle('hidden', screen !== 'over');
    if (screen === 'over') {
      $('final-score').textContent = String(state.score);
      $('final-grade').textContent = state.grade;
      $('final-words').textContent = String(state.found.length);
      $('final-best-word').textContent = state.bestWord || '—';
      $('final-best').textContent = String(state.best);
    }
  }

  return {
    draw(state, screen) {
      drawGrid(state.board, state.path, state.focus);
      firstDraw = false;
      drawWordBar(state);
      drawHud(state);
      drawOverlays(state, screen);
    },
    // Mark cells to pop with an animation before the next draw removes them.
    popCells(cells, cascade = false) {
      for (const { row, col } of cells) {
        const tile = this.lastBoard?.cells?.[row]?.[col];
        if (!tile) continue;
        const div = tiles.get(tile.id);
        if (div) div.classList.add(cascade ? 'cascade-pop' : 'pop');
      }
    },
    // Remember the board before a clear, so popCells can find the tile divs.
    rememberBoard(board) { this.lastBoard = board; },
    shakeGrid() {
      grid.classList.remove('shake');
      void grid.offsetWidth;
      grid.classList.add('shake');
    },
  };
}
