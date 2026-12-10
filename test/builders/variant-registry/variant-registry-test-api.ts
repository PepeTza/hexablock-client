import {
  type IGameSession,
  type IVariantFactory,
  VariantFactoryRegistry,
} from '@domain/engine/game/variant-factory';
import type { MoveResult } from '@domain/engine/game/session-states';

import { STUB_REJECTION, VariantFactoryMother } from './variant-factory-mother';

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

type SlideMove = { readonly direction: string };

/**
 * Testing API: the registry of variant factories (`VariantFactoryRegistry`,
 * CU-01, OCP). `given` records the game ids already registered; `when` asks
 * the Mother for the factories, registers them and runs one lookup or
 * registration; `then` checks what was found or how it was refused.
 */
export class VariantRegistryTestAPI {
  private readonly registeredIds: string[] = [];

  private registry: VariantFactoryRegistry | null = null;
  private readonly factories = new Map<string, IVariantFactory>();
  private found: IVariantFactory | null = null;
  private known: boolean | null = null;
  private failure: unknown = null;
  private sessionAnswers: readonly MoveResult[] = [];

  // GIVEN
  givenARegisteredVariant(gameId: string): this {
    this.registeredIds.push(gameId);
    return this;
  }

  // WHEN
  whenLookingUp(gameId: string): this {
    const registry = this.ready();
    this.known = registry.has(gameId);
    try {
      this.found = registry.get(gameId);
    } catch (error) {
      this.failure = error;
    }
    return this;
  }

  whenRegistering(gameId: string): this {
    const registry = this.ready();
    try {
      registry.register(
        gameId,
        VariantFactoryMother.aVariantFactory({ gameId }),
      );
    } catch (error) {
      this.failure = error;
    }
    return this;
  }

  /**
   * Plays a move of another variant on a session whose move type was erased:
   * implicitly (must not compile) and with an explicit cast.
   */
  whenAnErasedSessionIsUsedAsATypedOne(): this {
    const erased: IGameSession =
      VariantFactoryMother.aVariantFactory().createEngine({ seed: null });
    const playSlide = (session: IGameSession<SlideMove>) =>
      session.applyMove({ direction: 'EAST' });
    // @ts-expect-error an erased session cannot silently take another variant's moves
    const silently = playSlide(erased);
    const explicitly = playSlide(erased as IGameSession<SlideMove>);
    this.sessionAnswers = [silently, explicitly];
    return this;
  }

  // THEN
  thenTheRegisteredFactoryIsFound(gameId: string): this {
    expect(this.known).toBe(true);
    expect(this.found).toBe(this.factories.get(gameId));
    return this;
  }

  thenTheVariantIsUnknown(): this {
    expect(this.known).toBe(false);
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  /** Compile-time check, enforced by `npm run typecheck`. */
  thenOnlyTheExplicitCastCompiles(): this {
    const rejected = { kind: 'rejected', reason: STUB_REJECTION };
    expect(this.sessionAnswers).toEqual([rejected, rejected]);
    return this;
  }

  // Helpers
  private ready(): VariantFactoryRegistry {
    if (this.registry !== null) return this.registry;
    const registry = new VariantFactoryRegistry();
    for (const gameId of this.registeredIds) {
      const factory = VariantFactoryMother.aVariantFactory({ gameId });
      this.factories.set(gameId, factory);
      registry.register(gameId, factory);
    }
    this.registry = registry;
    return registry;
  }
}
