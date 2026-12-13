import {
  clearGroupDelay,
  clearTileFrame,
} from '@frameworks/ui/layout/lines-clear';
it('keeps the original pop, fade and delay for simultaneous lines', () => {
  expect(clearTileFrame(0, 0)).toEqual({ scale: 1, opacity: 1 });
  expect(clearTileFrame(88, 0)).toEqual({ scale: 1.07, opacity: 1 });
  expect(clearTileFrame(275, 0)).toEqual({ scale: 0.35, opacity: 0 });
  expect(clearTileFrame(12, 13)).toEqual({ scale: 1, opacity: 1 });
  expect(clearTileFrame(179, 91)).toEqual(clearTileFrame(88, 0));
  expect(clearTileFrame(366, 91)).toEqual(clearTileFrame(275, 0));
  expect(clearTileFrame(181.5, 0).opacity).toBeCloseTo(0.5);
});

it('matches the shared delay observed on every tile of a five-cell clear', () => {
  expect(clearGroupDelay(1)).toBe(0);
  expect(clearGroupDelay(5)).toBe(52);
  expect(clearGroupDelay(9)).toBe(91);
  expect(clearTileFrame(52, clearGroupDelay(5))).toEqual({
    scale: 1,
    opacity: 1,
  });
  expect(clearTileFrame(140, clearGroupDelay(5))).toEqual({
    scale: 1.07,
    opacity: 1,
  });
  expect(clearTileFrame(327, clearGroupDelay(5))).toEqual({
    scale: 0.35,
    opacity: 0,
  });
});
