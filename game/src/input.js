// Letterfall — input. Pointer drag across the grid builds the path; keyboard
// arrows move a focus tile, Space adds it, Enter submits, Esc clears, P pauses,
// M mutes. Buttons are plain DOM, wired by main.js through the actions below.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLEAR = 4;
export const ACTION_SUBMIT = 8;
export const ACTION_MUTE = 16;

export function createInput(doc, grid) {
  let actions = 0;
  let dragging = false;
  let focus = { row: 0, col: 0 };
  const pendingCells = [];

  function cellFromEvent(event) {
    const rect = grid.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.floor(x / 78);
    const row = Math.floor(y / 78);
    if (row < 0 || row >= 6 || col < 0 || col >= 6) return null;
    return { row, col };
  }

  grid.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const cell = cellFromEvent(event);
    if (!cell) return;
    dragging = true;
    focus = cell;
    pendingCells.length = 0;
    pendingCells.push(cell);
    grid.setPointerCapture(event.pointerId);
  });

  grid.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const cell = cellFromEvent(event);
    if (cell) pendingCells.push(cell);
  });

  grid.addEventListener('pointerup', () => { dragging = false; });
  grid.addEventListener('pointercancel', () => { dragging = false; });

  doc.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      event.preventDefault();
      actions |= key === ' ' ? ACTION_CONFIRM : ACTION_SUBMIT;
      return;
    }
    if (key === 'Escape') { actions |= ACTION_CLEAR; return; }
    if (key === 'p' || key === 'P') { actions |= ACTION_PAUSE; return; }
    if (key === 'm' || key === 'M') { actions |= ACTION_MUTE; return; }
    if (key.startsWith('Arrow')) {
      event.preventDefault();
      if (key === 'ArrowUp') focus = { row: Math.max(0, focus.row - 1), col: focus.col };
      if (key === 'ArrowDown') focus = { row: Math.min(5, focus.row + 1), col: focus.col };
      if (key === 'ArrowLeft') focus = { row: focus.row, col: Math.max(0, focus.col - 1) };
      if (key === 'ArrowRight') focus = { row: focus.row, col: Math.min(5, focus.col + 1) };
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeCells() {
      const cells = pendingCells.splice(0, pendingCells.length);
      return cells;
    },
    // Space (confirm) adds the focused tile to the path on keyboard-only play.
    focusCell() { return focus; },
  };
}
