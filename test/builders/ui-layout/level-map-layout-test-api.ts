import {
  buildZigzagLevelMap,
  type LevelMapLayout,
} from '@frameworks/ui/layout/level-map-layout';

/** A viewport width that fits the whole map (a regular phone). */
const PHONE_WIDTH = 390;

/**
 * The room the level map has on a portrait phone: a design budget of the
 * level selection screen, not a value of `src/` (nothing exports it).
 */
const PORTRAIT_MAP_BUDGET_DP = 640;

/**
 * The 640 dp portrait budget was designed for 10 levels. It is not the
 * bundled count: Hexa Fit bundles 15, which needs about 940 dp.
 */
const LEVELS_THAT_MUST_FIT = 10;

/**
 * Testing API: the zigzag map of level nodes (`buildZigzagLevelMap`), which
 * only the level selection view calls. `given` records the level count and
 * the viewport width; `when` lays the map out; `then` checks the nodes and
 * segments.
 */
export class LevelMapLayoutTestAPI {
  private count = 0;
  private width = PHONE_WIDTH;
  private layout: LevelMapLayout | undefined;

  givenALevelCount(count: number): this {
    this.count = count;
    return this;
  }

  givenTenLevels(): this {
    this.count = LEVELS_THAT_MUST_FIT;
    return this;
  }

  whenTheMapIsLaidOut(): this {
    this.layout = buildZigzagLevelMap(this.count, this.width);
    return this;
  }

  thenThereAreNoNodesNorSegments(): this {
    const layout = this.laidOut();
    expect(layout.nodes).toEqual([]);
    expect(layout.segments).toEqual([]);
    expect(layout.width).toBe(this.width);
    expect(layout.height).toBeGreaterThan(0);
    return this;
  }

  thenTheNodeIsCenteredWithNoSegments(): this {
    const layout = this.laidOut();
    expect(layout.nodes).toHaveLength(1);
    expect(layout.nodes[0]?.x).toBe(Math.round(this.width / 2));
    expect(layout.segments).toEqual([]);
    return this;
  }

  /** The second level is to the right, the third back in line, the fourth to the left. */
  thenNodesZigzagAroundTheFirstOne(): this {
    const [first, second, third, fourth] = this.laidOut().nodes;
    expect(second?.x).toBeGreaterThan(first?.x ?? 0);
    expect(third?.x).toBe(first?.x);
    expect(fourth?.x).toBeLessThan(first?.x ?? 0);
    return this;
  }

  thenEachLevelIsHigherThanThePrevious(): this {
    const { nodes } = this.laidOut();
    nodes.slice(1).forEach((node, index) => {
      expect(node.y).toBeLessThan(nodes[index]?.y ?? 0);
    });
    return this;
  }

  thenEveryNodeStaysInsideTheMap(): this {
    const { nodes, nodeRadius, width } = this.laidOut();
    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(nodeRadius);
      expect(node.x).toBeLessThanOrEqual(width - nodeRadius);
    }
    return this;
  }

  thenEachLevelJoinsTheNext(): this {
    const { nodes, segments } = this.laidOut();
    expect(segments).toHaveLength(nodes.length - 1);
    segments.forEach((segment, index) => {
      expect(segment.from).toEqual(nodes[index]);
      expect(segment.to).toEqual(nodes[index + 1]);
    });
    return this;
  }

  thenTheMapFitsThePortraitBudget(): this {
    expect(this.laidOut().height).toBeLessThanOrEqual(PORTRAIT_MAP_BUDGET_DP);
    return this;
  }

  private laidOut(): LevelMapLayout {
    if (this.layout === undefined) {
      throw new Error('LevelMapLayoutTestAPI: call whenTheMapIsLaidOut()');
    }
    return this.layout;
  }
}
