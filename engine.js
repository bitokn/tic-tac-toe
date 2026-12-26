export const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const COORDS = ["A1", "B1", "C1", "A2", "B2", "C2", "A3", "B3", "C3"];

export function createEmptyBoard() {
  return Array(9).fill(null);
}

export function getLegalMoves(board) {
  const moves = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

export function pickRandomLegalMove(board, rng = Math.random) {
  const legal = getLegalMoves(board);
  if (legal.length === 0) return null;
  const idx = Math.floor(rng() * legal.length);
  return legal[idx];
}

export function evaluateBoard(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { status: "win", winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { status: "draw", winner: null, line: null };
  }
  return { status: "playing", winner: null, line: null };
}

export function applyMove(board, index, player) {
  if (index < 0 || index >= 9 || board[index] !== null) {
    return null;
  }
  const next = board.slice();
  next[index] = player;
  return next;
}
