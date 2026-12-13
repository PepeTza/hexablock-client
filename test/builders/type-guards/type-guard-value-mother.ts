import { runInNewContext } from 'node:vm';

/** A class whose instances are objects but not plain records. */
class Box {
  constructor(readonly content: number) {}
}

/**
 * Object Mother: the `unknown` values the shared type guards narrow, named
 * by the kind of data a parser can receive.
 */
export const TypeGuardValueMother = {
  primitives(): readonly unknown[] {
    return [null, undefined, 0, 'text', true, Symbol('id'), 10n];
  },
  arrays(): readonly unknown[] {
    return [[], [1, 2], [{ q: 0 }]];
  },
  classInstances(): readonly unknown[] {
    return [new Date(0), new Map(), new Box(1)];
  },
  plainObjects(): readonly unknown[] {
    return [
      {},
      { q: 0, r: 1 },
      Object.create(null),
      Object.freeze({ id: 'a' }),
    ];
  },
  /** Plain objects built in another V8 realm, as a Node `Response` is. */
  plainObjectsFromAnotherRealm(): readonly unknown[] {
    return [
      runInNewContext('({ q: 0, r: 1 })'),
      runInNewContext('JSON.parse("{}")'),
    ];
  },
  fractionsAndNaN(): readonly unknown[] {
    return [1.5, -0.25, Number.NaN];
  },
  nonNumbers(): readonly unknown[] {
    return ['3', null, undefined, true, [3], { value: 3 }];
  },
};
