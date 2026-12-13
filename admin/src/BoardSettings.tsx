import type { BoardSettings as BoardConfig } from '@application/ports/admin-board-config-repository';
import type {
  LoadBoardConfigInput,
  SaveBoardConfigInput,
} from '@application/use-cases/board-settings';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { MERGE_BOARD_RADIUS_RANGE } from '@domain/content/board-config';
import type { GameId } from '@domain/progress/player-progress';
import { useEffect, useState, type FormEvent } from 'react';

/** The only game whose board size is server config today (#348). */
const GAME_ID: GameId = 'hexa-merge';

export interface BoardSettingsServices {
  readonly load: AsyncCommandService<LoadBoardConfigInput, BoardConfig>;
  readonly save: AsyncCommandService<SaveBoardConfigInput, BoardConfig>;
}

/** A hexagon of radius `r` has `3·r·(r + 1) + 1` cells. */
function cellsOf(radius: number): number {
  return 3 * radius * (radius + 1) + 1;
}

/**
 * The Hexa Merge board size (#348, api-contracts §8): shows the server's
 * radius and saves a new one. Shrinking the board warns that scores of games
 * already in progress, played on the larger board, can be rejected (RN-43).
 */
export function BoardSettings({ load, save }: BoardSettingsServices) {
  const [settings, setSettings] = useState<BoardConfig | null>(null);
  const [radius, setRadius] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    let active = true;
    void load
      .execute({ gameId: GAME_ID })
      .then((result) => {
        if (!active) return;
        if (result.isLeft()) setError(result.value.message);
        else {
          setSettings(result.value);
          setRadius(String(result.value.radius));
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('Board settings are unavailable.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  const chosen = radius === '' ? NaN : Number(radius);
  const shrinks = settings !== null && chosen < settings.radius;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || saving || settings === null) return;
    setError('');
    setStatus('');
    setSaving(true);
    const result = await save
      .execute({ gameId: GAME_ID, radius: chosen })
      .catch(() => null);
    setSaving(false);
    if (result === null) setError('Board settings are unavailable.');
    else if (result.isLeft()) setError(result.value.message);
    else {
      setSettings(result.value);
      setRadius(String(result.value.radius));
      setStatus('Board settings saved.');
    }
  }

  return (
    <section className="seed-card" aria-labelledby="board-settings-heading">
      <div className="seed-header">
        <h2 id="board-settings-heading">Hexa Merge board</h2>
        {settings && (
          <span className="seed-badge">Radius {settings.radius}</span>
        )}
      </div>
      {loading && (
        <p role="status" className="status-muted">
          Loading board settings…
        </p>
      )}
      {settings && (
        <form
          onSubmit={(event) => {
            void submit(event);
          }}
        >
          <fieldset className="seed-fieldset" disabled={saving}>
            <legend>Board size</legend>
            <p className="status-muted">
              {settings.updatedAt === null
                ? 'Default board: never changed.'
                : `Last changed ${settings.updatedAt}.`}
            </p>
            <div className="seed-fields">
              <label>
                Board radius
                <input
                  type="number"
                  inputMode="numeric"
                  min={MERGE_BOARD_RADIUS_RANGE.min}
                  max={MERGE_BOARD_RADIUS_RANGE.max}
                  step={1}
                  value={radius}
                  onChange={(event) => {
                    setRadius(event.target.value);
                    setError('');
                    setStatus('');
                  }}
                />
              </label>
            </div>
            <p className="seed-hint">
              Integer from {MERGE_BOARD_RADIUS_RANGE.min} to{' '}
              {MERGE_BOARD_RADIUS_RANGE.max}
              {Number.isInteger(chosen) && chosen > 0
                ? ` · ${cellsOf(chosen)} cells`
                : ''}
              .
            </p>
            {shrinks && (
              <p className="alert-banner">
                A smaller board can reject the scores of games already in
                progress on the current board.
              </p>
            )}
            <div className="seed-actions">
              <button type="submit" className="btn-primary">
                Save board
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {error && (
        <p role="alert" className="alert-banner">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="status-banner">
          {status}
        </p>
      )}
    </section>
  );
}
