import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  appendRoundedPolygon,
  appendSymbolPath,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import {
  ARCILLA_TILES,
  type TileSymbol,
} from '@frameworks/ui/theme/arcilla-theme';
import { Skia } from '@shopify/react-native-skia';
import {
  commandsOf,
  type PathCommand,
} from '@test/support/native-modules/react-native-skia';

import { countOf, straightOutline } from './path-commands';
import { PolygonMother, type PolygonShape, polygonOf } from './polygon-mother';

/** Every symbol a tile can carry, once each (read from the theme). */
export const TILE_SYMBOLS: readonly TileSymbol[] = [
  ...new Set(ARCILLA_TILES.map(({ symbol }) => symbol)),
];

/** A cutback fraction well past the most the rounding allows. */
const A_HUGE_CUTBACK = 1;
const AN_EVEN_HUGER_CUTBACK = 10;
/** A positive cutback that rounds every corner without reaching the limit. */
const A_SMALL_CUTBACK = 0.1;

/**
 * Testing API: the path a polygon or a tile symbol is drawn with
 * (`appendRoundedPolygon`, `appendSymbolPath`). The stand-in of Skia records
 * every command the builder receives; `when` draws on a fresh builder and
 * reads them back with `commandsOf`, `then` checks what was drawn.
 */
export class PolygonPathTestAPI {
  private shape: PolygonShape | 'tiny' = 'hexagon';
  private cutback = 0;
  private commands: readonly PathCommand[] | undefined;
  private otherCommands: readonly PathCommand[] | undefined;
  private corners: readonly BoardPoint[] = [];
  private symbol: TileSymbol = 'dot';

  givenAHexagon(): this {
    this.shape = 'hexagon';
    return this;
  }

  givenASquare(): this {
    this.shape = 'square';
    return this;
  }

  givenAPolygonOfFewerThanThreeCorners(): this {
    this.shape = 'segment';
    return this;
  }

  givenATinySquare(): this {
    this.shape = 'tiny';
    return this;
  }

  givenASmallCutback(): this {
    this.cutback = A_SMALL_CUTBACK;
    return this;
  }

  givenNoCutback(): this {
    this.cutback = 0;
    return this;
  }

  givenACutbackBeyondTheLimit(): this {
    this.cutback = A_HUGE_CUTBACK;
    return this;
  }

  givenTheSymbol(symbol: TileSymbol): this {
    this.symbol = symbol;
    return this;
  }

  whenTheCornersAreRounded(): this {
    this.corners = this.polygon();
    this.commands = this.rounded(this.cutback);
    return this;
  }

  /** The same polygon with an even larger cutback, to compare with. */
  whenTheCornersAreRoundedAgainWithAnEvenLargerCutback(): this {
    this.otherCommands = this.rounded(AN_EVEN_HUGER_CUTBACK);
    return this;
  }

  whenTheSymbolIsDrawn(): this {
    this.corners = this.polygon();
    const builder = Skia.PathBuilder.Make();
    appendSymbolPath(builder, this.corners, this.symbol);
    this.commands = commandsOf(builder.build());
    return this;
  }

  /** One curve and one straight edge per corner, in a single closed path. */
  thenEveryCornerIsRounded(): this {
    const commands = this.drawn();
    expect(countOf(commands, 'quadTo')).toBe(this.corners.length);
    expect(countOf(commands, 'lineTo')).toBe(this.corners.length);
    expect(countOf(commands, 'moveTo')).toBe(1);
    expect(countOf(commands, 'close')).toBe(1);
    return this;
  }

  /** The last edge ends where the path started, on the way back to corner one. */
  thenThePathComesBackToWhereItStarted(): this {
    const commands = this.drawn();
    const start = commands.find(({ op }) => op === 'moveTo');
    const lines = commands.filter(({ op }) => op === 'lineTo');
    expect(lines[lines.length - 1]?.args).toEqual(start?.args);
    return this;
  }

  thenTheEdgesAreStraight(): this {
    expect(this.drawn()).toEqual(straightOutline(this.corners));
    return this;
  }

  thenTheLargerCutbackDrawsTheSamePath(): this {
    expect(this.otherCommands).toEqual(this.drawn());
    return this;
  }

  thenNothingIsDrawn(): this {
    expect(this.drawn()).toEqual([]);
    return this;
  }

  thenTheDotIsACircle(): this {
    expect(countOf(this.drawn(), 'addCircle')).toBe(1);
    return this;
  }

  /** Every symbol but the dot is made of closed shapes. */
  thenTheSymbolIsClosedShapes(): this {
    const commands = this.drawn();
    expect(countOf(commands, 'close')).toBeGreaterThan(0);
    expect(countOf(commands, 'moveTo')).toBe(countOf(commands, 'close'));
    return this;
  }

  private rounded(cutback: number): readonly PathCommand[] {
    const builder = Skia.PathBuilder.Make();
    appendRoundedPolygon(builder, this.polygon(), cutback);
    return commandsOf(builder.build());
  }

  private polygon(): readonly BoardPoint[] {
    return this.shape === 'tiny'
      ? PolygonMother.aTinySquare()
      : polygonOf(this.shape);
  }

  private drawn(): readonly PathCommand[] {
    if (this.commands === undefined) {
      throw new Error('PolygonPathTestAPI: call a when first');
    }
    return this.commands;
  }
}
