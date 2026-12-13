import boardArtFit from '../../../../assets/arcilla/board-art-fit.png';
import boardArtLines from '../../../../assets/arcilla/board-art-lines.png';
import boardArtMerge from '../../../../assets/arcilla/board-art-merge.png';
import boardArtSort from '../../../../assets/arcilla/board-art-sort.png';
import fitAlphaPreview from '../../../../assets/arcilla/fit-alpha.webp';
import fitFront from '../../../../assets/arcilla/fit-front.webp';
import gameTitleFit from '../../../../assets/arcilla/game-title-fit.png';
import gameTitleLines from '../../../../assets/arcilla/game-title-lines.png';
import gameTitleMerge from '../../../../assets/arcilla/game-title-merge.png';
import gameTitleSort from '../../../../assets/arcilla/game-title-sort.png';
import hexahubWordmark from '../../../../assets/arcilla/hexahub-wordmark.png';
import linesAlphaPreview from '../../../../assets/arcilla/lines-alpha.webp';
import linesFront from '../../../../assets/arcilla/lines-front.webp';
import menuTitleFit from '../../../../assets/arcilla/menu-title-fit.png';
import menuTitleLines from '../../../../assets/arcilla/menu-title-lines.png';
import menuTitleMerge from '../../../../assets/arcilla/menu-title-merge.png';
import menuTitleSort from '../../../../assets/arcilla/menu-title-sort.png';
import mergeAlphaPreview from '../../../../assets/arcilla/merge-alpha.webp';
import mergeFront from '../../../../assets/arcilla/merge-front.webp';
import playEmblem from '../../../../assets/arcilla/play-emblem.png';
import rankingEmblem from '../../../../assets/arcilla/ranking-emblem.png';
import settingsIcon from '../../../../assets/arcilla/settings-icon.png';
import sortAlphaPreview from '../../../../assets/arcilla/sort-alpha.webp';
import sortFront from '../../../../assets/arcilla/sort-front.webp';
import tabFit from '../../../../assets/arcilla/tab-fit.png';
import tabLines from '../../../../assets/arcilla/tab-lines.png';
import tabMerge from '../../../../assets/arcilla/tab-merge.png';
import tabSort from '../../../../assets/arcilla/tab-sort.png';

/** One transparent image/animation export with its exact source pixel dimensions. */
export interface ArcillaArtworkAsset {
  readonly source: number;
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: number;
}

function asset(
  source: number,
  width: number,
  height: number,
): ArcillaArtworkAsset {
  return { source, width, height, aspectRatio: width / height };
}

/** Shared transparent UI chrome artwork (`ARTWORK-MANIFEST.md`). */
export const ARCILLA_CHROME_ARTWORK = {
  hexahubWordmark: asset(hexahubWordmark, 1068, 444),
  playEmblem: asset(playEmblem, 282, 282),
  rankingEmblem: asset(rankingEmblem, 180, 180),
  settingsIcon: asset(settingsIcon, 120, 120),
} as const;

/** Per-variant transparent artwork set (titles, static PNG, animated WebP, dock icon). */
export interface ArcillaVariantArtwork {
  readonly menuTitle: ArcillaArtworkAsset;
  readonly gameTitle: ArcillaArtworkAsset;
  readonly boardArt: ArcillaArtworkAsset;
  readonly boardFront: ArcillaArtworkAsset;
  readonly boardPreview: ArcillaArtworkAsset;
  readonly tabIcon: ArcillaArtworkAsset;
}

const VARIANT_ARTWORK: Readonly<Record<string, ArcillaVariantArtwork>> = {
  'hexa-lines': {
    menuTitle: asset(menuTitleLines, 858, 348),
    gameTitle: asset(gameTitleLines, 702, 306),
    boardArt: asset(boardArtLines, 320, 296),
    boardFront: asset(linesFront, 720, 720),
    boardPreview: asset(linesAlphaPreview, 720, 720),
    tabIcon: asset(tabLines, 132, 132),
  },
  'hexa-fit': {
    menuTitle: asset(menuTitleFit, 858, 348),
    gameTitle: asset(gameTitleFit, 702, 306),
    boardArt: asset(boardArtFit, 355, 258),
    boardFront: asset(fitFront, 720, 720),
    boardPreview: asset(fitAlphaPreview, 720, 720),
    tabIcon: asset(tabFit, 132, 132),
  },
  'hexa-sort': {
    menuTitle: asset(menuTitleSort, 858, 348),
    gameTitle: asset(gameTitleSort, 702, 306),
    boardArt: asset(boardArtSort, 430, 396),
    boardFront: asset(sortFront, 720, 720),
    boardPreview: asset(sortAlphaPreview, 720, 720),
    tabIcon: asset(tabSort, 132, 132),
  },
  'hexa-merge': {
    menuTitle: asset(menuTitleMerge, 858, 348),
    gameTitle: asset(gameTitleMerge, 702, 306),
    boardArt: asset(boardArtMerge, 445, 420),
    boardFront: asset(mergeFront, 720, 720),
    boardPreview: asset(mergeAlphaPreview, 720, 720),
    tabIcon: asset(tabMerge, 132, 132),
  },
};

/** Returns the transparent artwork bundle for a variant, or `undefined` for new variants. */
export function arcillaVariantArtwork(
  gameId: string,
): ArcillaVariantArtwork | undefined {
  return VARIANT_ARTWORK[gameId];
}
