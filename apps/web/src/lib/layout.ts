export interface GridLayout {
  cols: number;
  rows: number;
  tileWidth: number;
  tileHeight: number;
}

/**
 * Finds the column count that maximises tile area for `count` tiles of a
 * fixed aspect ratio inside a `width × height` box.
 */
export function computeGrid(
  count: number,
  width: number,
  height: number,
  gap = 8,
  aspect = 16 / 9,
): GridLayout {
  if (count <= 0 || width <= 0 || height <= 0) {
    return { cols: 1, rows: 1, tileWidth: Math.max(width, 0), tileHeight: Math.max(height, 0) };
  }
  let best: GridLayout = { cols: 1, rows: count, tileWidth: 0, tileHeight: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const maxW = (width - gap * (cols - 1)) / cols;
    const maxH = (height - gap * (rows - 1)) / rows;
    if (maxW <= 0 || maxH <= 0) continue;
    let tileWidth = maxW;
    let tileHeight = tileWidth / aspect;
    if (tileHeight > maxH) {
      tileHeight = maxH;
      tileWidth = tileHeight * aspect;
    }
    if (tileWidth * tileHeight > best.tileWidth * best.tileHeight) {
      best = { cols, rows, tileWidth: Math.floor(tileWidth), tileHeight: Math.floor(tileHeight) };
    }
  }
  return best;
}
