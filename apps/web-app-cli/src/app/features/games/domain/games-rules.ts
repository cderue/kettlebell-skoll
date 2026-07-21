/**
 * Game rules for the two-player half-snatch race.
 * Pure domain — no Angular, no DOM.
 */
export const WIN_SCORE = 100;

export type GameWinner = 1 | 2 | null;

/**
 * Returns the winning player number (1 or 2) once a player reaches WIN_SCORE
 * valid reps. The first player to reach the threshold wins; ties resolve to
 * player 1 (cannot happen frame-to-frame since reps are processed sequentially
 * but kept deterministic).
 */
export function determineWinner(player1Reps: number, player2Reps: number): GameWinner {
  if (player1Reps >= WIN_SCORE && player1Reps >= player2Reps) return 1;
  if (player2Reps >= WIN_SCORE) return 2;
  return null;
}
