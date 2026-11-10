import { describe, expect, it } from 'vitest';
import { WIN_SCORE, determineWinner } from './games-rules';

describe('determineWinner', () => {
  it('returns null while both players are below WIN_SCORE', () => {
    expect(determineWinner(0, 0)).toBeNull();
    expect(determineWinner(WIN_SCORE - 1, WIN_SCORE - 1)).toBeNull();
  });

  it('returns 1 when player 1 reaches WIN_SCORE first', () => {
    expect(determineWinner(WIN_SCORE, WIN_SCORE - 1)).toBe(1);
  });

  it('returns 2 when player 2 reaches WIN_SCORE first', () => {
    expect(determineWinner(WIN_SCORE - 1, WIN_SCORE)).toBe(2);
  });

  it('handles overshooting beyond WIN_SCORE', () => {
    expect(determineWinner(WIN_SCORE + 5, 50)).toBe(1);
    expect(determineWinner(10, WIN_SCORE + 3)).toBe(2);
  });
});
