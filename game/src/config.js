// Letterfall — tuning constants. One place for every number the game balances on:
// grid size, round length, scoring, cascade rules and storage keys.
export const GRID = 6;
export const ROUND_SECONDS = 90;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const MAX_CASCADE_PASSES = 5;
export const BEST_KEY = 'letterfall-best';
export const SEED_DEFAULT = 7;

// Letter values, Scrabble-style: common letters are cheap, rare letters pay.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

// Length bonus on top of the letters' face value.
export function lengthBonus(len) {
  if (len >= 7) return 10;
  if (len === 6) return 6;
  if (len === 5) return 3;
  return 0;
}

// Streak multiplier: consecutive valid words without a miss pay more.
export function streakMultiplier(streak) {
  return 1 + Math.min(Math.max(streak, 0), 3) * 0.5;
}

// End-of-round grades, by score.
export function gradeFor(score) {
  if (score >= 200) return 'Gravity Genius';
  if (score >= 120) return 'Wordsmith';
  if (score >= 60) return 'Warming Up';
  return 'First Drops';
}
