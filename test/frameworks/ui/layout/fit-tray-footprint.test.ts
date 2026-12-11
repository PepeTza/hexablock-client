import { fitTrayFootprint } from '@frameworks/ui/layout/fit-tray-footprint';

describe('HexaFit tray footprint', () => {
  it('centers an asymmetric piece and reserves space for the full rotation', () => {
    const centers = [
      { x: -1, y: 0 },
      { x: 0, y: 0 },
      { x: 0.5, y: -1 },
    ];
    const vertices = [
      { x: -1.8, y: 0.5 },
      { x: 1.2, y: -1.5 },
    ];
    const { center, radius } = fitTrayFootprint(centers, vertices, 0.2);

    expect(center.x).toBeCloseTo(-1 / 6);
    expect(center.y).toBeCloseTo(-1 / 3);
    for (const vertex of vertices) {
      for (let step = 0; step < 24; step++) {
        const angle = (step * Math.PI) / 12;
        const x = vertex.x - center.x;
        const y = vertex.y + 0.2 - center.y;
        expect(
          Math.abs(x * Math.cos(angle) - y * Math.sin(angle)),
        ).toBeLessThanOrEqual(radius);
        expect(
          Math.abs(x * Math.sin(angle) + y * Math.cos(angle)),
        ).toBeLessThanOrEqual(radius);
      }
    }
  });
});
