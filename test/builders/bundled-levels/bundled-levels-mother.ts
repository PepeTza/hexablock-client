/** One variant's bundled levels: its folder and how many it must ship. */
export interface BundledCatalogue {
  readonly gameId: string;
  readonly expectedCount: number;
}

/**
 * Object Mother (test data): the catalogues of levels bundled with the app.
 * The counts are the requirement the tests protect (implementation plan §2:
 * Hexa Fit ships 15 levels, Hexa Sort 10), so they are written here by hand
 * and not read from `src/`: a count taken from the app's own list could never
 * disagree with it. Every actor goes through `build`, which refuses a
 * catalogue with no folder or no levels.
 */
export class BundledLevelsMother {
  static aFitCatalogue(): BundledCatalogue {
    return BundledLevelsMother.build('hexa-fit', 15);
  }

  static aSortCatalogue(): BundledCatalogue {
    return BundledLevelsMother.build('hexa-sort', 10);
  }

  private static build(
    gameId: string,
    expectedCount: number,
  ): BundledCatalogue {
    if (gameId.trim() === '' || !(expectedCount >= 1)) {
      throw new Error(
        'BundledLevelsMother: refused a catalogue with no folder or no levels',
      );
    }
    return { gameId, expectedCount };
  }
}
