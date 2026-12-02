import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelValidationResult } from '@domain/content/level-validator';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import type { SortSpecReading } from '@domain/variants/hexa-sort/sort-level-validator';

/** The example of `api-contracts.md` §6: a valid Sort v1 level. */
const VALID_SPEC: Record<string, unknown> = {
  radius: 2,
  blocked: [{ q: 0, r: 0 }],
  initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
  colors: 4,
  tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
  goals: 5,
};

/** Testing API for the Hexa Sort level validator (RN-25, api-contracts §6). */
export class SortLevelTestBuilder {
  private readonly validator = createHexSortLevelValidator();
  private gameId = 'hexa-sort';
  private schemaVersion = 1;
  private spec: Record<string, unknown> = { ...VALID_SPEC };
  private result: LevelValidationResult | null = null;
  private reading: SortSpecReading<HexCoord> | null = null;

  givenTheGame(gameId: string): this {
    this.gameId = gameId;
    return this;
  }

  givenTheSchemaVersion(version: number): this {
    this.schemaVersion = version;
    return this;
  }

  /** Replaces one top-level field of the spec; `undefined` removes it. */
  givenTheSpecField(name: string, value: unknown): this {
    const spec = { ...this.spec, [name]: value };
    if (value === undefined) delete spec[name];
    this.spec = spec;
    return this;
  }

  givenTheTrayField(name: string, value: unknown): this {
    const tray = this.spec.tray;
    return this.givenTheSpecField('tray', {
      ...(typeof tray === 'object' ? tray : {}),
      [name]: value,
    });
  }

  givenTheStacks(...stacks: unknown[]): this {
    return this.givenTheSpecField('initialStacks', stacks);
  }

  /** Blocks every cell of the board but the one of the initial stack. */
  givenEveryFreeCellIsBlocked(): this {
    const board = BoardShape.ofRadius(new HexGeometry(), 2);
    const stackCell = new HexCoord(1, -1).key();
    return this.givenTheSpecField(
      'blocked',
      board.coords
        .filter((cell) => cell.key() !== stackCell)
        .map(({ q, r }) => ({ q, r })),
    );
  }

  whenTheLevelIsValidated(): this {
    this.result = this.validator.validate(
      LevelBuilder.fromData({
        id: 'sort-example',
        gameId: this.gameId,
        order: 1,
        schemaVersion: this.schemaVersion,
        publishedAt: '2026-12-02T00:00:00Z',
        spec: this.spec,
      }),
    );
    return this;
  }

  whenTheSpecIsRead(): this {
    this.reading = this.validator.readSpec(this.spec);
    return this;
  }

  thenTheLevelIsValid(): void {
    expect(this.result).toEqual({ valid: true });
  }

  thenTheErrorIsAt(field: string): void {
    expect(this.result).toMatchObject({ valid: false, errors: [{ field }] });
  }

  thenTheGameReadsTheSpec(): void {
    expect(this.reading).toEqual({
      valid: true,
      spec: {
        radius: 2,
        blocked: [new HexCoord(0, 0)],
        initialStacks: [{ cell: new HexCoord(1, -1), chips: [0, 0, 1] }],
        tray: { colors: 4, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
        goalTarget: 5,
      },
    });
  }
}
