/**
 * Centralized Arcilla visual tokens (`docs/visual-research/DESIGN-TOKENS.md`)
 * for the HexaHUB UI layer: colors, beveled clay geometry ratios, tile
 * symbols, Merge power-of-2 palette, and Reanimated motion timings.
 */
export const ARCILLA_COLORS = {
  brandName: 'HexaHUB',
  contentPrimary: '#4A261F',
  contentSecondary: '#75432E',
  contentInverse: '#FFF1CF',
  headingFace: '#FFF1CA',
  headingEdge: '#5E2E1E',
  surfaceCream: '#FFF5DD',
  surfaceCreamWarm: '#F4DCB8',
  surfaceCreamBorder: '#D3A682',
  cardDarkClay: '#683929',
  cardDarkClayDeep: '#4B281E',
  cardDarkClayBorder: '#3B1C13',
  cellInsetUpper: '#84614E',
  cellInsetMiddle: '#AC826B',
  cellInsetLower: '#BF9880',
  cellRim: '#CDA082',
  cellRimHighlight: '#EAC3A1',
  cellEdge: '#54362C',
  boardShadow: 'rgba(55, 20, 7, 0.32)',
  trayRimTop: '#9F654E',
  trayRimBottom: '#69432F',
  trayInset: '#573326',
  controlFaceTop: '#FFF3D6',
  controlFaceBottom: '#E9BD88',
  controlEdge: '#8E5036',
  progressFillStart: '#FFE198',
  progressFillEnd: '#EDA14A',
  progressTrack: '#4A291F',
  primaryPillStart: '#B65134',
  primaryPillEnd: '#863821',
  badgeDark: '#2B1610',
  badgeBorder: '#F7D8AD',
  goldStar: '#FCD574',
  goldStarBorder: '#C78533',
  mutedStar: 'rgba(255, 241, 207, 0.25)',
  nodeCompletedStart: '#54977F',
  nodeCompletedEnd: '#2C6252',
  nodeCurrentStart: '#FFD88C',
  nodeCurrentEnd: '#EDA14A',
  nodeLockedFace: '#B69581',
  nodeLockedEdge: '#704F3F',
  toggleOn: '#2D7D69',
  toggleOff: '#B89581',
  previewValid: '#53A88B',
  previewInvalid: '#D45A4A',
  previewClearing: '#F3B44E',
  dockSurface: '#F3D4A6',
  dockTopHighlight: '#FCE8C8',
  dockTabActive: '#FFF6E3',
  dockTabActiveBorder: '#8E5036',
  rankingStripFace: '#FCE9C2',
  rankingStripBorder: '#D2A276',
  rankingStripLip: '#A8734F',
  // Below: colours that used to be written in the screens (#345), grouped by
  // the surface that draws them. Values are unchanged; equal values in
  // different roles keep their own names.
  pauseOverlay: 'rgba(43, 22, 16, 0.58)',
  floatingCellShadow: '#38201855',
  linesDragGhost: '#94a3b866',
  loading: {
    backdropTop: '#64372E',
    backdropGlow: '#A45E40',
    base: '#45251F',
    orbit: '#EABB8266',
    spark: '#FFE3A3',
    trackFace: '#41231F',
    trackBorder: '#B47754',
    segmentFace: '#E9B568',
    segmentHighlight: '#FFE1A3',
  },
  menu: {
    sparkOrbit: 'rgba(255, 243, 214, 0.28)',
    spark: 'rgba(255, 245, 221, 0.72)',
    iconButtonHighlight: 'rgba(255, 248, 232, 0.7)',
    rankingStripHighlight: 'rgba(255, 248, 232, 0.72)',
  },
  sortHover: {
    openFace: '#E9C57199',
    blockedFace: '#A9362F44',
    blockedEdge: '#993E3666',
  },
  reward: {
    pulse: '#FFE5A1',
    spark: '#FFE8A5',
    bannerBorder: '#FFD29A',
    title: '#FFF1CD',
    titleShadow: '#4A271F',
    scoreFace: '#FFD474',
    scoreBorder: '#FFE9AC',
    points: '#733A20',
    linesAccent: '#963D24',
    sortAccent: '#864328',
    mergeComboAccent: '#70466E',
    recordAccent: '#8E502A',
    recordScorePill: '#F0AB47',
  },
  result: {
    background: '#492419',
    victoryBackdropTop: '#71361F',
    victoryBackdropMiddle: '#B55C26',
    victoryBackdropBottom: '#67331F',
    defeatBackdropTop: '#673022',
    defeatBackdropMiddle: '#87402A',
    defeatBackdropBottom: '#492419',
    victoryRaysCentre: '#FFD57A48',
    victoryRaysEdge: '#FFD57A00',
    defeatRaysCentre: '#F8A76D27',
    defeatRaysEdge: '#F8A76D00',
    victoryBurstCentre: '#FFC55480',
    victoryBurstEdge: '#EF9A2200',
    defeatBurstCentre: '#DE825331',
    defeatBurstEdge: '#C2613800',
    starGlow: '#FFD388',
    starFaceTop: '#FFF2B4',
    starFaceMiddle: '#F4C963',
    starFaceBottom: '#CC752F',
    starOutline: '#FFF0B4',
    laurelStem: '#F3B75E',
    laurelLeaf: '#F4B961',
    primaryAction: '#4D795D',
    menuActionFace: '#723E2B',
    menuActionBorder: '#DCA97D',
    defeatSeed: '#F0BA94',
    defeatEmblemShadow: '#4D2319',
    defeatEmblemRim: '#A65333',
    defeatEmblemFaceTop: '#F7A677',
    defeatEmblemFaceMiddle: '#D4774D',
    defeatEmblemFaceBottom: '#B65B37',
    defeatEmblemHighlight: '#FFC097',
    defeatEmblemCrackLight: '#F2A477',
    defeatEmblemCrack: '#57271C',
    defeatShardShadow: '#592A1D',
    defeatShardTop: '#F4A371',
    defeatShardBottom: '#B9613B',
  },
} as const;

export interface ArcillaVariantTheme {
  readonly backgroundTop: string;
  readonly backgroundGlow: string;
  readonly backgroundBottom: string;
  readonly menuBackgroundTop: string;
  readonly menuBackgroundGlow: string;
  readonly menuBackgroundBottom: string;
  readonly primaryPillStart: string;
  readonly primaryPillEnd: string;
  readonly bannerStart: string;
  readonly bannerEnd: string;
  readonly bannerEdge: string;
  readonly dockAccent: string;
  readonly wordmarkPrefix: string;
  readonly wordmarkMain: string;
}

const DEFAULT_VARIANT_THEME: ArcillaVariantTheme = {
  backgroundTop: '#EDAE75',
  backgroundGlow: '#FFDAA0',
  backgroundBottom: '#CF8257',
  menuBackgroundTop: '#EDAA73',
  menuBackgroundGlow: '#FFE0AA',
  menuBackgroundBottom: '#C77855',
  primaryPillStart: '#B65134',
  primaryPillEnd: '#863821',
  bannerStart: '#B65134',
  bannerEnd: '#863821',
  bannerEdge: '#5E2416',
  dockAccent: '#9F5338',
  wordmarkPrefix: 'HEXA',
  wordmarkMain: 'HUB',
};

const VARIANT_THEMES: Record<string, ArcillaVariantTheme> = {
  'hexa-lines': {
    backgroundTop: '#EDAE75',
    backgroundGlow: '#FFDAA0',
    backgroundBottom: '#CF8257',
    menuBackgroundTop: '#EDAA73',
    menuBackgroundGlow: '#FFE0AA',
    menuBackgroundBottom: '#C77855',
    primaryPillStart: '#B65134',
    primaryPillEnd: '#863821',
    bannerStart: '#B65134',
    bannerEnd: '#863821',
    bannerEdge: '#5E2416',
    dockAccent: '#B65134',
    wordmarkPrefix: 'HEXA',
    wordmarkMain: 'LINES',
  },
  'hexa-fit': {
    backgroundTop: '#C7B078',
    backgroundGlow: '#F5D7A6',
    backgroundBottom: '#8AA48A',
    menuBackgroundTop: '#C4BA87',
    menuBackgroundGlow: '#F7DFA8',
    menuBackgroundBottom: '#8BA487',
    primaryPillStart: '#4D8873',
    primaryPillEnd: '#2C6252',
    bannerStart: '#4D8873',
    bannerEnd: '#2C6252',
    bannerEdge: '#1E463A',
    dockAccent: '#3C7563',
    wordmarkPrefix: 'HEXA',
    wordmarkMain: 'FIT',
  },
  'hexa-sort': {
    backgroundTop: '#C87A55',
    backgroundGlow: '#EEAA73',
    backgroundBottom: '#915039',
    menuBackgroundTop: '#D78C64',
    menuBackgroundGlow: '#F5C18C',
    menuBackgroundBottom: '#A45743',
    primaryPillStart: '#944736',
    primaryPillEnd: '#652D26',
    bannerStart: '#944736',
    bannerEnd: '#652D26',
    bannerEdge: '#4A1E19',
    dockAccent: '#944736',
    wordmarkPrefix: 'HEXA',
    wordmarkMain: 'SORT',
  },
  'hexa-merge': {
    backgroundTop: '#C99892',
    backgroundGlow: '#EAC0AA',
    backgroundBottom: '#946171',
    menuBackgroundTop: '#CE9B99',
    menuBackgroundGlow: '#F2D2AE',
    menuBackgroundBottom: '#956B85',
    primaryPillStart: '#8B5472',
    primaryPillEnd: '#6D3C58',
    bannerStart: '#8B5472',
    bannerEnd: '#6D3C58',
    bannerEdge: '#4A263B',
    dockAccent: '#7C4866',
    wordmarkPrefix: 'HEXA',
    wordmarkMain: 'MERGE',
  },
};

/** Returns the Arcilla theme for a game id, falling back gracefully for new variants. */
export function arcillaVariantTheme(gameId: string): ArcillaVariantTheme {
  return VARIANT_THEMES[gameId] ?? DEFAULT_VARIANT_THEME;
}

export type TileSymbol =
  | 'spark'
  | 'leaf'
  | 'crescent'
  | 'diamond'
  | 'ring'
  | 'chevron'
  | 'cross'
  | 'dot';

export interface ArcillaTileSwatch {
  readonly face: string;
  readonly highlight: string;
  readonly side: string;
  readonly mark: string;
  readonly symbol: TileSymbol;
  readonly text: string;
}

/**
 * Eight distinct sculpted clay swatches pairing hue + embossed geometric mark
 * for color-blind clarity (RF-19 / Arcilla mobile set).
 */
export const ARCILLA_TILES: readonly ArcillaTileSwatch[] = [
  {
    face: '#DA684A',
    highlight: '#F39A7D',
    side: '#77302A',
    mark: '#7A2A1C',
    symbol: 'spark',
    text: '#FFF1CF',
  },
  {
    face: '#4B9784',
    highlight: '#82C3AC',
    side: '#1D554E',
    mark: '#154D43',
    symbol: 'leaf',
    text: '#FFF1CF',
  },
  {
    face: '#EBB765',
    highlight: '#FFE099',
    side: '#8A532B',
    mark: '#81501D',
    symbol: 'crescent',
    text: '#4A261F',
  },
  {
    face: '#A36D9F',
    highlight: '#C89AC5',
    side: '#68426D',
    mark: '#522C54',
    symbol: 'diamond',
    text: '#FFF1CF',
  },
  {
    face: '#66A1BD',
    highlight: '#8EC1D8',
    side: '#305F79',
    mark: '#264C63',
    symbol: 'ring',
    text: '#FFF1CF',
  },
  {
    face: '#DE9B4F',
    highlight: '#F4BE78',
    side: '#995321',
    mark: '#743E1E',
    symbol: 'chevron',
    text: '#4A261F',
  },
  {
    face: '#BE5D76',
    highlight: '#DF8B9F',
    side: '#732D42',
    mark: '#541E2F',
    symbol: 'cross',
    text: '#FFF1CF',
  },
  {
    face: '#889E5C',
    highlight: '#B0C482',
    side: '#4E602D',
    mark: '#38461E',
    symbol: 'dot',
    text: '#FFF1CF',
  },
];

const FALLBACK_TILE: ArcillaTileSwatch = {
  face: '#DA684A',
  highlight: '#F39A7D',
  side: '#77302A',
  mark: '#7A2A1C',
  symbol: 'spark',
  text: '#FFF1CF',
};

/** Returns an Arcilla clay swatch cleanly cycling when index exceeds 8. */
export function arcillaTileAt(index: number): ArcillaTileSwatch {
  const safe =
    ((index % ARCILLA_TILES.length) + ARCILLA_TILES.length) %
    ARCILLA_TILES.length;
  return ARCILLA_TILES[safe] ?? FALLBACK_TILE;
}

export interface ArcillaMergeSwatch {
  readonly face: string;
  readonly highlight: string;
  readonly side: string;
  readonly text: string;
}

const MERGE_PALETTE: ReadonlyMap<number, ArcillaMergeSwatch> = new Map([
  [
    2,
    { face: '#4B9784', highlight: '#82C3AC', side: '#1D554E', text: '#FFF1CF' },
  ],
  [
    4,
    { face: '#EBB765', highlight: '#FFE099', side: '#8A532B', text: '#4A261F' },
  ],
  [
    8,
    { face: '#DA684A', highlight: '#F39A7D', side: '#77302A', text: '#FFF1CF' },
  ],
  [
    16,
    { face: '#DE9B4F', highlight: '#F4BE78', side: '#995321', text: '#4A261F' },
  ],
  [
    32,
    { face: '#66A1BD', highlight: '#8EC1D8', side: '#305F79', text: '#FFF1CF' },
  ],
  [
    64,
    { face: '#3D8475', highlight: '#7BBBA1', side: '#194A42', text: '#FFF1CF' },
  ],
  [
    128,
    { face: '#A36D9F', highlight: '#C89AC5', side: '#68426D', text: '#FFF1CF' },
  ],
  [
    256,
    { face: '#CE813D', highlight: '#ECA864', side: '#7E4518', text: '#FFF1CF' },
  ],
  [
    512,
    { face: '#B84D35', highlight: '#E98060', side: '#6A241A', text: '#FFF1CF' },
  ],
  [
    1024,
    { face: '#F2C15D', highlight: '#FFE39D', side: '#8A532B', text: '#4A261F' },
  ],
]);

const FALLBACK_HIGH_MERGE: ArcillaMergeSwatch = {
  face: '#8E496E',
  highlight: '#BA759A',
  side: '#51233E',
  text: '#FFF1CF',
};

const HIGH_MERGE_SWATCHES: readonly ArcillaMergeSwatch[] = [
  FALLBACK_HIGH_MERGE,
  { face: '#C9653B', highlight: '#EC9367', side: '#6D3018', text: '#FFF1CF' },
  { face: '#2F6F66', highlight: '#65A499', side: '#163D38', text: '#FFF1CF' },
];

/** Returns the clay face/side/text swatch for any power-of-two Merge tile value. */
export function arcillaMergeSwatch(value: number): ArcillaMergeSwatch {
  const exact = MERGE_PALETTE.get(value);
  if (exact !== undefined) return exact;
  const power = Math.max(0, Math.round(Math.log2(Math.max(2, value))) - 11);
  return (
    HIGH_MERGE_SWATCHES[power % HIGH_MERGE_SWATCHES.length] ??
    FALLBACK_HIGH_MERGE
  );
}

export const ARCILLA_GEOMETRY = {
  cellScale: 0.98,
  tileScale: 0.92,
  cellInsetScale: 0.83,
  cornerCutback: 0.1,
  cellRimWidth: 1,
  tileSideDepth: 0.14,
  stackLayerDepth: 0.15,
  statRadius: 14,
  trayRadius: 25,
  restartWidth: 52,
  restartHeight: 47,
  restartRadius: 17,
  selectorDockHeight: 99,
  playEmblemSize: 70,
  minimumTouchTarget: 44,
} as const;

export const ARCILLA_MOTION = {
  pressMs: 100,
  releaseMs: 150,
  placementMs: 180,
  rejectionMs: 160,
  starRevealMs: 160,
  /** When each earned star appears on the result screen, from its opening. */
  starRevealDelaysMs: [500, 800, 1120],
  resultScoreDelayMs: 280,
  resultScoreCountUpMs: 1250,
  resultScoreTickMs: 32,
  loadingLogoEnterMs: 420,
  loadingSpriteEnterMs: 540,
  loadingSpriteDelayMs: 65,
  loadingSpriteStaggerMs: 72,
  loadingSegmentEnterMs: 260,
  loadingSegmentDelayMs: 120,
  loadingSegmentStaggerMs: 54,
  leaderboardRowEnterMs: 220,
  leaderboardRowStaggerMs: 45,
} as const;
