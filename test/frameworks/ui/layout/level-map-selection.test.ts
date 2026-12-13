import { sameLevelSelection } from '@frameworks/ui/layout/level-map-selection';
const entry = {
  id: 'a',
  order: 1,
  locked: false,
  completed: false,
  bestScore: 0,
  stars: 0,
};
const selection = { levels: [entry], totalStars: 0, completedLevels: 0 };
it('reuses the map only when ordered levels and progress are identical', () => {
  expect(
    sameLevelSelection(selection, { ...selection, levels: [{ ...entry }] }),
  ).toBe(true);
  for (const change of [
    { id: 'b' },
    { order: 2 },
    { locked: true },
    { completed: true },
    { bestScore: 5 },
    { stars: 1 },
  ]) {
    expect(
      sameLevelSelection(selection, {
        ...selection,
        levels: [{ ...entry, ...change }],
      }),
    ).toBe(false);
  }
  expect(sameLevelSelection(selection, { ...selection, levels: [] })).toBe(
    false,
  );
  expect(sameLevelSelection(selection, { ...selection, totalStars: 1 })).toBe(
    false,
  );
  expect(
    sameLevelSelection(selection, { ...selection, completedLevels: 1 }),
  ).toBe(false);
});
