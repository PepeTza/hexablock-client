import type { LevelDraft } from '@application/ports/level-publisher';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { ILevelValidationError } from '@domain/content/level-validator';
import type {
  LevelDefinition,
  LevelSpec,
} from '@domain/content/level-definition';
import { isSeedValue, type SeedConfig } from '@domain/content/seed-config';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { SORT_SPEC_V1 } from '@domain/variants/hexa-sort/sort-level-validator';
import { useState } from 'react';

const CELL_SIZE = 26;
const GRID = BoardShape.ofRadius(new HexGeometry(), SORT_SPEC_V1.radius).coords;
const CONFIRM_MESSAGE =
  'Publish this Hexa Sort level? A published level can never be changed or removed.';

/** A cell the admin marked: blocked, or holding a stack of chips. */
type MarkedCell =
  | { readonly kind: 'blocked' }
  | { readonly kind: 'stack'; readonly chips: string };

interface Fields {
  readonly colors: string;
  readonly goals: string;
  readonly minHeight: string;
  readonly maxHeight: string;
  readonly maxColorsPerStack: string;
}

const DEFAULT_FIELDS: Fields = {
  colors: '3',
  goals: '5',
  minHeight: '2',
  maxHeight: '5',
  maxColorsPerStack: '2',
};

const FIELD_LABELS: ReadonlyArray<readonly [keyof Fields, string]> = [
  ['colors', 'Colors'],
  ['goals', 'Goals'],
  ['minHeight', 'Tray min height'],
  ['maxHeight', 'Tray max height'],
  ['maxColorsPerStack', 'Most colors per tray stack'],
];

type Message = { readonly kind: 'error' | 'ok'; readonly text: string };

type CellKind = 'free' | MarkedCell['kind'];

const CELL_KINDS: readonly CellKind[] = ['free', 'blocked', 'stack'];

function isCellKind(value: string): value is CellKind {
  return CELL_KINDS.some((kind) => kind === value);
}

/** The mark of a cell of this kind; a new stack starts with one chip `0`. */
function markOf(kind: CellKind): MarkedCell | undefined {
  if (kind === 'free') return undefined;
  return kind === 'blocked'
    ? { kind: 'blocked' }
    : { kind: 'stack', chips: '0' };
}

/** `"0, 0,1"` → `[0, 0, 1]`; anything else is left for the validator. */
function readChips(text: string): number[] {
  return text
    .split(/[\s,]+/)
    .filter((part) => part.length > 0)
    .map(Number);
}

function polygon({ q, r }: HexCoord): string {
  const x = 150 + CELL_SIZE * Math.sqrt(3) * (q + r / 2);
  const y = 130 + CELL_SIZE * 1.5 * r;
  return Array.from({ length: 6 }, (_, corner) => {
    const angle = ((corner * 60 - 30) * Math.PI) / 180;
    return [
      x + (CELL_SIZE - 1) * Math.cos(angle),
      y + (CELL_SIZE - 1) * Math.sin(angle),
    ].join(',');
  }).join(' ');
}

function fillOf(mark: MarkedCell | undefined): string {
  if (mark === undefined) return '#edf2f6';
  return mark.kind === 'blocked' ? '#415969' : '#b75d40';
}

/** Checks a Sort spec: the same validator the use case runs (`main.tsx`). */
export interface SortSpecChecker {
  readSpec(spec: unknown):
    | { readonly valid: true }
    | {
        readonly valid: false;
        readonly errors: readonly ILevelValidationError[];
      };
}

/** What the editor needs: the publish use case and the Sort validator. */
export interface SortLevelEditorServices {
  readonly createLevel: AsyncCommandService<LevelDraft, LevelDefinition>;
  readonly validator: SortSpecChecker;
}

/**
 * Hexa Sort level editor (CU-17): the admin marks blocked cells and initial
 * stacks on the radius-2 board, sets colours, goals, tray and seed mode, and
 * publishes. The component only builds the level and shows results; the use
 * case validates it with the game's validator before anything is sent.
 */
export function SortLevelEditor({
  createLevel,
  validator,
  confirm = (message) => window.confirm(message),
}: SortLevelEditorServices & {
  readonly confirm?: (message: string) => boolean;
}) {
  const [marks, setMarks] = useState<ReadonlyMap<string, MarkedCell>>(
    new Map(),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>(DEFAULT_FIELDS);
  const [seedMode, setSeedMode] = useState<SeedConfig['mode']>('random');
  const [seedValue, setSeedValue] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [publishing, setPublishing] = useState(false);

  const selectedMark = selected === null ? undefined : marks.get(selected);
  /** Each stack's cell and chips, in board order (the order they are published in). */
  const stacks = GRID.flatMap((cell) => {
    const mark = marks.get(cell.key());
    return mark?.kind === 'stack' ? [[cell.key(), mark.chips] as const] : [];
  });

  /** Selecting a cell never changes it: its kind is set apart (#263). */
  function selectCell(key: string) {
    setSelected(key);
  }

  function setKind(kind: CellKind) {
    if (selected === null || kind === (selectedMark?.kind ?? 'free')) return;
    const next = markOf(kind);
    const updated = new Map(marks);
    if (next === undefined) updated.delete(selected);
    else updated.set(selected, next);
    setMarks(updated);
    setMessage(null);
  }

  function setChips(chips: string) {
    if (selected === null) return;
    setMarks(new Map(marks).set(selected, { kind: 'stack', chips }));
  }

  function buildSpec(): LevelSpec {
    const blocked: { q: number; r: number }[] = [];
    const initialStacks: {
      cell: { q: number; r: number };
      chips: number[];
    }[] = [];
    for (const { q, r } of GRID) {
      const mark = marks.get(`${q},${r}`);
      if (mark?.kind === 'blocked') blocked.push({ q, r });
      if (mark?.kind === 'stack') {
        initialStacks.push({ cell: { q, r }, chips: readChips(mark.chips) });
      }
    }
    return {
      radius: SORT_SPEC_V1.radius,
      blocked,
      initialStacks,
      colors: Number(fields.colors),
      tray: {
        size: SORT_SPEC_V1.traySize,
        minHeight: Number(fields.minHeight),
        maxHeight: Number(fields.maxHeight),
        maxColorsPerStack: Number(fields.maxColorsPerStack),
      },
      goals: Number(fields.goals),
    };
  }

  /** The first problem of the drawn level, or `null` when it is valid. */
  function firstError(): string | null {
    const reading = validator.readSpec(buildSpec());
    const [first] = reading.valid ? [] : reading.errors;
    return first === undefined ? null : `${first.field}: ${first.message}`;
  }

  function validate() {
    const error = firstError();
    setMessage(
      error === null
        ? { kind: 'ok', text: 'The level is valid. It can be published.' }
        : { kind: 'error', text: error },
    );
  }

  async function publish() {
    if (publishing) return;
    const seed = Number(seedValue);
    if (
      seedMode === 'fixed' &&
      (seedValue.trim() === '' || !isSeedValue(seed))
    ) {
      setMessage({
        kind: 'error',
        text: 'Use an integer seed between 0 and 4294967295.',
      });
      return;
    }
    // Validate before asking: confirming a level that then fails is noise.
    const error = firstError();
    if (error !== null) {
      setMessage({ kind: 'error', text: error });
      return;
    }
    if (!confirm(CONFIRM_MESSAGE)) return;

    setPublishing(true);
    setMessage(null);
    // A rejection must still show an error and unlock Publish (#346).
    try {
      const outcome = await createLevel.execute({
        gameId: 'hexa-sort',
        schemaVersion: SORT_SPEC_V1.schemaVersion,
        spec: buildSpec(),
        seedConfig:
          seedMode === 'fixed'
            ? { mode: 'fixed', value: seed }
            : { mode: 'random' },
      });
      setMessage(
        outcome.isRight()
          ? {
              kind: 'ok',
              text: `Published as level ${outcome.value.order} (${outcome.value.id}).`,
            }
          : { kind: 'error', text: outcome.value.message },
      );
    } catch (error) {
      setMessage({ kind: 'error', text: publishErrorText(error) });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <section className="editor-section" aria-labelledby="sort-editor-heading">
      <div className="editor-header">
        <h2 id="sort-editor-heading">Hexa Sort level editor</h2>
      </div>
      <div className="editor-grid">
        <fieldset className="editor-panel">
          <legend>Board: click a cell to select it</legend>
          <div className="canvas-frame">
            <svg
              width="300"
              height="260"
              viewBox="0 0 300 260"
              style={{ maxWidth: '100%', height: 'auto' }}
            >
              {GRID.map((cell) => {
                const key = cell.key();
                const mark = marks.get(key);
                return (
                  <polygon
                    key={key}
                    className="hex-cell-interactive"
                    points={polygon(cell)}
                    tabIndex={0}
                    role="button"
                    aria-label={`Cell ${key}, ${mark?.kind ?? 'free'}`}
                    fill={fillOf(mark)}
                    stroke={key === selected ? '#d8a31a' : '#415969'}
                    strokeWidth={key === selected ? 3 : 1}
                    onClick={() => selectCell(key)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        selectCell(key);
                      }
                    }}
                  />
                );
              })}
            </svg>
          </div>
          {selected !== null && (
            <p aria-live="polite">Selected cell {selected}</p>
          )}
          {selected !== null && (
            <label>
              Cell kind
              <select
                value={selectedMark?.kind ?? 'free'}
                onChange={(event) => {
                  const kind = event.target.value;
                  if (isCellKind(kind)) setKind(kind);
                }}
              >
                {CELL_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selectedMark?.kind === 'stack' && (
            <label>
              Chips, bottom to top
              <input
                value={selectedMark.chips}
                onChange={(event) => setChips(event.target.value)}
              />
            </label>
          )}
          <h3 id="sort-stacks">Stacks</h3>
          {stacks.length === 0 ? (
            <p>No stacks yet</p>
          ) : (
            <ul aria-labelledby="sort-stacks">
              {stacks.map(([key, chips]) => (
                <li key={key}>{`${key}: ${chips}`}</li>
              ))}
            </ul>
          )}
        </fieldset>
        <div className="editor-controls">
          <fieldset className="editor-panel">
            <legend>Colors, goals and tray</legend>
            {FIELD_LABELS.map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  type="number"
                  value={fields[name]}
                  onChange={(event) =>
                    setFields({ ...fields, [name]: event.target.value })
                  }
                />
              </label>
            ))}
          </fieldset>
          <fieldset className="editor-panel">
            <legend>Seed</legend>
            <label>
              Seed mode
              <select
                value={seedMode}
                onChange={(event) =>
                  setSeedMode(
                    event.target.value === 'fixed' ? 'fixed' : 'random',
                  )
                }
              >
                <option value="random">random</option>
                <option value="fixed">fixed</option>
              </select>
            </label>
            {seedMode === 'fixed' && (
              <label>
                Seed
                <input
                  type="number"
                  value={seedValue}
                  onChange={(event) => setSeedValue(event.target.value)}
                />
              </label>
            )}
          </fieldset>
          <div className="editor-actions">
            <button type="button" className="btn-secondary" onClick={validate}>
              Validate
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={publishing}
              onClick={() => {
                void publish();
              }}
            >
              Publish
            </button>
          </div>
        </div>
      </div>
      {message?.kind === 'error' && (
        <p role="alert" className="alert-banner">
          {message.text}
        </p>
      )}
      {message?.kind === 'ok' && (
        <p role="status" className="solution-status">
          {message.text}
        </p>
      )}
    </section>
  );
}

/** The message of whatever a failed publish threw, as `FitLevelEditor` shows it. */
function publishErrorText(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return typeof error === 'string' ? error : 'Unable to publish the level.';
}
