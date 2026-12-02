// Letterfall — boot and the game loop. Screens: title (with the how-to-play panel),
// play, paused, over. The loop runs on requestAnimationFrame; the board logic
// lives in board.js, the drawing in render.js, input in input.js.
//
// ?seed=N fixes the deal. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { GRID, ROUND_SECONDS, MIN_WORD, BEST_KEY, SEED_DEFAULT, gradeFor } from './config.js';
import { createRandom } from './random.js';
import { createBoard, boardWord, extendPath, scoreWord, clearPath, runCascades } from './board.js';
import { isWord } from './words.js';
import { createRenderer } from './render.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_CLEAR, ACTION_SUBMIT, ACTION_MUTE } from './input.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const doc = document;
const status = doc.getElementById('status');
const renderer = createRenderer(doc);
const sound = createSound();
const input = createInput(doc, doc.getElementById('grid'));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function freshState() {
  return {
    board: createBoard(createRandom(dealSeed)),
    // One refill stream for the whole round, separate from the opening deal.
    random: createRandom((dealSeed ^ 0x9e3779b9) >>> 0),
    path: [],
    pathWord: '',
    score: 0,
    best: readBest(),
    bestWord: '',
    timeLeft: ROUND_SECONDS,
    streak: 0,
    found: [],
    message: { text: 'Spell a word, then press Enter or Submit.', kind: 'info' },
    grade: '',
    screen: 'title',
  };
}

// Every new game deals a different board: the seed steps by a prime each round,
// while ?seed=N still fixes the opening deal (and the screenshots) exactly.
let gamesPlayed = 0;
let dealSeed = seed;

const state = freshState();

function announce(message) {
  status.textContent = message;
}

function setMessage(text, kind = 'info') {
  state.message = { text, kind };
}

function clearPathSelection() {
  state.path = [];
  state.pathWord = '';
}

// Submit the selected path as a word. A valid word scores, pops, refills with
// gravity and may cascade; an invalid one shakes and breaks the streak.
function submitWord() {
  const word = state.pathWord;
  if (word.length < MIN_WORD) return;
  if (!isWord(word)) {
    state.streak = 0;
    renderer.shakeGrid();
    sound.miss();
    setMessage(`"${word}" is not in the word list — streak lost.`, 'bad');
    announce(`Not a word: ${word}.`);
    clearPathSelection();
    return;
  }
  const points = scoreWord(word, state.streak);
  renderer.rememberBoard(state.board);
  renderer.popCells(state.path, false);
  clearPath(state.board, state.path, state.random);
  state.score += points;
  state.streak += 1;
  if (word.length > (state.bestWord?.length ?? 0)) state.bestWord = word;
  state.found.push({ word, points, cascade: false });
  sound.word();
  setMessage(`"${word}" scores +${points}.`, 'good');
  announce(`${word} scores ${points} points.`);
  clearPathSelection();
  // The twist: tiles that fall into place can spell a word on their own.
  const cascades = runCascades(state.board, state.random);
  for (const hit of cascades) {
    state.score += hit.points;
    state.found.push({ word: hit.word, points: hit.points, cascade: true });
    sound.cascade();
    setMessage(`CASCADE! Falling tiles spelled "${hit.word}" for +${hit.points}.`, 'cascade');
    announce(`Cascade: ${hit.word} for ${hit.points} points.`);
  }
}

function startGame() {
  const keepBest = state.best;
  gamesPlayed += 1;
  dealSeed = (seed + gamesPlayed * 7919) >>> 0;
  Object.assign(state, freshState(), { best: keepBest });
  state.screen = 'play';
  setMessage('Spell a word, then press Enter or Submit.', 'info');
  announce(`Playing. ${ROUND_SECONDS} seconds. Spell words on the grid.`);
}

function endGame() {
  state.screen = 'over';
  state.timeLeft = 0;
  state.grade = gradeFor(state.score);
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
  sound.over();
  announce(`Time! Score ${state.score}, ${state.grade}. Best ${state.best}.`);
}

function runShot(name) {
  const staged = stageShot(name, state, renderer);
  state.screen = staged.screen;
  let painted = 0;
  function paint() {
    renderer.draw(state, state.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();

  function handlePointerCells() {
    for (const cell of input.takeCells()) {
      const before = state.path.length;
      state.path = extendPath(state.path, cell);
      state.pathWord = boardWord(state.board, state.path);
      if (state.path.length > before) sound.tick(state.path.length);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      doc.getElementById('btn-sound').textContent = muted ? 'Sound: off' : 'Sound: on';
      return;
    }
    if (state.screen === 'title' || state.screen === 'over') {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (state.screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        state.screen = 'play';
        announce('Playing.');
      }
      return;
    }
    // Playing.
    if (actions & ACTION_PAUSE) {
      state.screen = 'paused';
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CLEAR) {
      clearPathSelection();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      state.path = extendPath(state.path, input.focusCell());
      state.pathWord = boardWord(state.board, state.path);
      return;
    }
    if (actions & ACTION_SUBMIT) submitWord();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handlePointerCells();
    handleActions();
    if (state.screen === 'play') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) endGame();
    }
    state.focus = input.focusCell();
    renderer.draw(state, state.screen);
  }

  // Buttons.
  doc.getElementById('btn-start').addEventListener('click', startGame);
  doc.getElementById('btn-again').addEventListener('click', startGame);
  doc.getElementById('btn-resume').addEventListener('click', () => { state.screen = 'play'; });
  doc.getElementById('btn-submit').addEventListener('click', submitWord);
  doc.getElementById('btn-clear').addEventListener('click', clearPathSelection);
  doc.getElementById('btn-new').addEventListener('click', startGame);
  doc.getElementById('btn-sound').addEventListener('click', () => {
    const muted = sound.toggleMute();
    doc.getElementById('btn-sound').textContent = muted ? 'Sound: off' : 'Sound: on';
  });

  // Leaving the tab pauses a running game rather than letting the clock run out.
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden && state.screen === 'play') {
      state.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Letterfall. Press Space or click Start to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
