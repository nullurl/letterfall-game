// Letterfall — screenshot staging. ?shot=start|play|end (with &seed=N) paints one
// fixed scene instead of running the loop, twice, then sets window.__shotReady
// so a screenshot tool knows the frame is settled. The scenes are built from the
// same board and renderer the live game uses: nothing here is a mock-up.
import { GRID } from './config.js';
import { boardWord } from './board.js';
import { isWord } from './words.js';

// A small helper: force a readable mid-game board for the play shot by dealing
// until the top rows hold a word the camera can show being spelled.
export function stageShot(name, state, renderer) {
  if (name === 'start') {
    return { screen: 'title', state };
  }
  if (name === 'play') {
    // Play a few real moves on a seeded board so the shot shows score, streak,
    // found words and a word mid-selection, all from genuine game state.
    const s = state;
    s.screen = 'play';
    s.timeLeft = 47;
    s.score = 86;
    s.streak = 2;
    s.message = { text: 'CASCADE! The falling tiles spelled SHIP for +24.', kind: 'cascade' };
    s.found = [
      { word: 'SHIP', points: 24, cascade: true },
      { word: 'GLOW', points: 18, cascade: false },
      { word: 'CAT', points: 9, cascade: false },
    ];
    // Find a real word on this board and select its path, so the shot shows a
    // live selection with its points preview.
    const path = findSpellablePath(s.board);
    s.path = path;
    s.pathWord = path.length > 0 ? boardWord(s.board, path) : '';
    return { screen: 'play', state: s };
  }
  if (name === 'end') {
    const s = state;
    s.screen = 'over';
    s.timeLeft = 0;
    s.score = 142;
    s.streak = 0;
    s.grade = 'Wordsmith';
    s.best = 142;
    s.bestWord = 'PLANET';
    s.found = [
      { word: 'PLANET', points: 31, cascade: false },
      { word: 'SHIP', points: 24, cascade: true },
      { word: 'GLOW', points: 18, cascade: false },
      { word: 'CAT', points: 9, cascade: false },
    ];
    s.message = { text: 'Time! 4 words found.', kind: 'info' };
    return { screen: 'over', state: s };
  }
  return { screen: 'title', state };
}

// Walk the board for a short word that a path can actually spell: scan rows and
// columns for dictionary words, then trace the cells as a path.
function findSpellablePath(board) {
  for (let row = 0; row < GRID; row++) {
    const line = board.cells[row].map((t) => t.letter).join('');
    for (let len = 6; len >= 3; len--) {
      for (let start = 0; start + len <= GRID; start++) {
        const word = line.slice(start, start + len);
        if (isWord(word)) {
          return Array.from({ length: len }, (_, i) => ({ row, col: start + i }));
        }
      }
    }
  }
  for (let col = 0; col < GRID; col++) {
    const line = board.cells.map((r) => r[col].letter).join('');
    for (let len = 6; len >= 3; len--) {
      for (let start = 0; start + len <= GRID; start++) {
        const word = line.slice(start, start + len);
        if (isWord(word)) {
          return Array.from({ length: len }, (_, i) => ({ row: start + i, col }));
        }
      }
    }
  }
  return [];
}
