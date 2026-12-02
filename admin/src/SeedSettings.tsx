import type { AsyncCommandService } from '@application/use-cases/use-case';
import type {
  LoadSeedConfigsInput,
  SaveSeedConfigInput,
} from '@application/use-cases/seed-settings';
import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import { type SeedMode, seedScopeOf } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';
import { useEffect, useState, type FormEvent } from 'react';

import type { SeedVariantOption } from './seed-variants';

export interface SeedSettingsServices {
  /** The variants of the panel; those that use a seed are listed (D-15). */
  readonly variants: readonly SeedVariantOption[];
  readonly load: AsyncCommandService<
    LoadSeedConfigsInput,
    readonly SeedSettingsEntry[]
  >;
  readonly save: AsyncCommandService<SaveSeedConfigInput, void>;
}

export function SeedSettings({ variants, load, save }: SeedSettingsServices) {
  const seeded = variants.filter((variant) => seedScopeOf(variant) !== 'none');
  const [gameId, setGameId] = useState<GameId>(seeded[0]?.gameId ?? '');
  const selected = seeded.find((variant) => variant.gameId === gameId);
  // A variant with a seed per level is edited one level at a time.
  const perLevel = selected !== undefined && seedScopeOf(selected) === 'level';
  const [entries, setEntries] = useState<readonly SeedSettingsEntry[]>([]);
  const [levelId, setLevelId] = useState('');
  const [mode, setMode] = useState<SeedMode>('random');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(selected !== undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  function select(entry: SeedSettingsEntry | undefined) {
    setLevelId(entry?.levelId ?? '');
    setMode(entry?.config.mode ?? 'random');
    setValue(entry?.config.mode === 'fixed' ? String(entry.config.value) : '');
  }

  useEffect(() => {
    if (selected === undefined) return;
    let active = true;
    void load
      .execute({ gameId })
      .then((result) => {
        if (!active) return;
        if (result.isLeft()) {
          setError(result.value.message);
          setEntries([]);
        } else {
          setEntries(result.value);
          select(result.value[0]);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('Seed settings are unavailable.');
        setEntries([]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId, load, selected]);

  const currentEntry = entries.find(
    (entry) => entry.levelId === (perLevel ? levelId : null),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || saving || entries.length === 0) return;
    setError('');
    setStatus('');
    setSaving(true);
    const result = await save
      .execute({
        target: perLevel ? { gameId, levelId } : { gameId },
        config:
          mode === 'random'
            ? { mode }
            : { mode, value: value === '' ? NaN : Number(value) },
      })
      .catch(() => null);
    setSaving(false);
    if (result === null) {
      setError('Seed settings are unavailable.');
    } else if (result.isLeft()) {
      setError(result.value.message);
    } else {
      const config =
        mode === 'random' ? { mode } : { mode, value: Number(value) };
      setEntries(
        entries.map((entry) =>
          entry.levelId === (perLevel ? levelId : null)
            ? { ...entry, config }
            : entry,
        ),
      );
      setStatus('Seed settings saved.');
    }
  }

  if (selected === undefined) {
    return (
      <section className="seed-card" aria-labelledby="seed-settings-heading">
        <h2 id="seed-settings-heading">Seed settings</h2>
        <p className="status-muted">No game has seed settings.</p>
      </section>
    );
  }

  return (
    <section className="seed-card" aria-labelledby="seed-settings-heading">
      <div className="seed-header">
        <h2 id="seed-settings-heading">Seed settings</h2>
        {currentEntry && (
          <span className="seed-badge">
            {currentEntry.config.mode === 'fixed'
              ? `Fixed · ${currentEntry.config.value}`
              : 'Random'}
          </span>
        )}
      </div>
      <div className="field-group">
        <label>
          Game
          <select
            value={gameId}
            disabled={saving}
            onChange={(event) => {
              const next = event.target.value;
              if (!seeded.some((variant) => variant.gameId === next)) return;
              setEntries([]);
              setLoading(true);
              setError('');
              setStatus('');
              setGameId(next);
            }}
          >
            {seeded.map((variant) => (
              <option key={variant.gameId} value={variant.gameId}>
                {variant.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loading && (
        <p role="status" className="status-muted">
          Loading seed settings…
        </p>
      )}
      {!loading && !error && entries.length === 0 && (
        <p className="status-muted">No seed configurations available.</p>
      )}
      {entries.length > 0 && (
        <form
          onSubmit={(event) => {
            void submit(event);
          }}
        >
          <fieldset className="seed-fieldset" disabled={saving}>
            <legend>Seed configuration</legend>
            <div className="seed-fields">
              {perLevel && (
                <label>
                  Level
                  <select
                    value={levelId}
                    onChange={(event) => {
                      select(
                        entries.find(
                          (entry) => entry.levelId === event.target.value,
                        ),
                      );
                      setError('');
                      setStatus('');
                    }}
                  >
                    {entries.map((entry) => (
                      <option key={entry.levelId} value={entry.levelId ?? ''}>
                        {entry.levelId}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Mode
                <select
                  value={mode}
                  onChange={(event) => {
                    setMode(
                      event.target.value === 'fixed' ? 'fixed' : 'random',
                    );
                    setError('');
                    setStatus('');
                  }}
                >
                  <option value="random">Random</option>
                  <option value="fixed">Fixed</option>
                </select>
              </label>
              {mode === 'fixed' && (
                <label>
                  Fixed seed
                  <input
                    type="number"
                    min="0"
                    max="4294967295"
                    step="1"
                    required
                    value={value}
                    onChange={(event) => {
                      setValue(event.target.value);
                      setError('');
                      setStatus('');
                    }}
                  />
                </label>
              )}
            </div>
            {mode === 'fixed' && (
              <p className="seed-hint">
                Unsigned 32-bit integer from 0 to 4294967295.
              </p>
            )}
            <div className="seed-actions">
              <button type="submit" className="btn-primary">
                Save seed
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
