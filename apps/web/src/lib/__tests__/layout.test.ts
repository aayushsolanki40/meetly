import { describe, expect, it } from 'vitest';
import { computeGrid } from '../layout';

describe('computeGrid', () => {
  it('fills a 16:9 box with a single tile', () => {
    expect(computeGrid(1, 1600, 900, 0)).toEqual({
      cols: 1,
      rows: 1,
      tileWidth: 1600,
      tileHeight: 900,
    });
  });

  it('places two tiles side by side on wide screens', () => {
    const g = computeGrid(2, 1600, 600);
    expect(g.cols).toBe(2);
    expect(g.rows).toBe(1);
  });

  it('stacks tiles on tall, narrow screens', () => {
    const g = computeGrid(2, 400, 900);
    expect(g.cols).toBe(1);
    expect(g.rows).toBe(2);
  });

  it('uses a 3x3 grid for 9 tiles in a 16:9 box', () => {
    const g = computeGrid(9, 1600, 900);
    expect([g.cols, g.rows]).toEqual([3, 3]);
  });

  it('never overflows the container', () => {
    for (let n = 1; n <= 16; n++) {
      const g = computeGrid(n, 1280, 720, 8);
      expect(g.cols * g.tileWidth + (g.cols - 1) * 8).toBeLessThanOrEqual(1280);
      expect(g.rows * g.tileHeight + (g.rows - 1) * 8).toBeLessThanOrEqual(720);
      expect(g.cols * g.rows).toBeGreaterThanOrEqual(n);
    }
  });

  it('handles empty or zero-size containers', () => {
    expect(computeGrid(0, 100, 100).cols).toBe(1);
    expect(computeGrid(3, 0, 0).tileWidth).toBe(0);
  });
});
