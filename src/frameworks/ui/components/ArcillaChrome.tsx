import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Game-icons.net, CC BY 3.0. Credits and modifications in assets/arcilla/header-icons.txt.
import pauseIcon from '../../../../assets/arcilla/header-pause.png';
import settingsIcon from '../../../../assets/arcilla/header-settings.png';
import { arcillaVariantArtwork } from '../theme/arcilla-artwork';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { ArcillaPressable } from './ArcillaPressable';

/** Square cream-clay header action (`44x44` minimum touch target, DESIGN-TOKENS). */
export function ArcillaIconButton({
  icon,
  label,
  onPress,
  testID,
}: {
  readonly icon: string;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID?: string;
}) {
  return (
    <ArcillaPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      elevated
      style={styles.iconButton}
    >
      {icon === 'pause' || icon === 'settings' ? (
        <Image
          accessible={false}
          source={icon === 'pause' ? pauseIcon : settingsIcon}
          style={styles.actionIcon}
        />
      ) : (
        <Text accessible={false} style={styles.iconButtonGlyph}>
          {icon}
        </Text>
      )}
    </ArcillaPressable>
  );
}

/** Sculpted hexagonal-ribbon clay game wordmark (`HEXA` cap + variant name). */
export function ArcillaWordmark({
  gameId,
  title,
  prefix = 'HEXA',
  compact = false,
}: {
  readonly gameId: string;
  readonly title?: string;
  readonly prefix?: string;
  readonly compact?: boolean;
}) {
  const theme = arcillaVariantTheme(gameId);
  const label = title ?? theme.wordmarkMain;
  return (
    <View style={styles.wordmarkWrap}>
      <View style={styles.wordmarkPrefixPill}>
        <Text style={styles.wordmarkPrefixText}>{prefix}</Text>
      </View>
      <View
        style={[
          styles.wordmarkBanner,
          compact && styles.wordmarkBannerCompact,
          {
            backgroundColor: theme.bannerStart,
            borderColor: theme.bannerEdge,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.wordmarkText, compact && styles.wordmarkTextCompact]}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

export function ArcillaGameTitle({
  gameId,
  title,
  compact = false,
}: {
  readonly gameId: string;
  readonly title: string;
  readonly compact?: boolean;
}) {
  const artwork = arcillaVariantArtwork(gameId)?.gameTitle;
  const { width } = useWindowDimensions();
  const artworkWidth = Math.min(
    compact ? 114 : 218,
    Math.max(0, width - 2 * (14 + 96 + 4)),
  );
  return artwork === undefined ? (
    <ArcillaWordmark gameId={gameId} title={title} compact />
  ) : (
    <Image
      source={artwork.source}
      accessibilityRole="header"
      accessibilityLabel={`Hexa ${title}`}
      contentFit="contain"
      style={{
        width: artworkWidth,
        height: artworkWidth / artwork.aspectRatio,
      }}
    />
  );
}

/** Unified top bar respecting device safe area with back, center slot, and right action. */
export function ArcillaHeader({
  left,
  center,
  right,
  sideWidth = 48,
}: {
  readonly left?: ReactNode;
  readonly center?: ReactNode;
  readonly right?: ReactNode;
  readonly sideWidth?: number;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 14) }]}>
      <View style={[styles.headerSide, { width: sideWidth }]}>{left}</View>
      <View style={styles.headerCenter}>{center}</View>
      <View
        style={[styles.headerSide, styles.headerRight, { width: sideWidth }]}
      >
        {right}
      </View>
    </View>
  );
}

/** Tactile cream or accented HUD stat pill with left emblem, caption, and bold numeral. */
export function ArcillaStatPill({
  icon,
  caption,
  value,
  accentColor,
  style,
}: {
  readonly icon?: string;
  readonly caption: string;
  readonly value: string;
  readonly accentColor?: string;
  readonly style?: StyleProp<ViewStyle>;
}) {
  const accented = accentColor !== undefined;
  return (
    <View
      style={[
        styles.statPill,
        accented && {
          backgroundColor: accentColor,
          borderColor: ARCILLA_COLORS.cardDarkClayBorder,
        },
        style,
      ]}
    >
      {icon !== undefined ? (
        <View
          style={[
            styles.statBadge,
            accented && { backgroundColor: ARCILLA_COLORS.badgeDark },
          ]}
        >
          <Text
            accessible={false}
            style={[
              styles.statBadgeGlyph,
              accented && { color: ARCILLA_COLORS.goldStar },
            ]}
          >
            {icon}
          </Text>
        </View>
      ) : null}
      <View style={styles.statText}>
        <Text
          numberOfLines={1}
          style={[
            styles.statCaption,
            accented && { color: ARCILLA_COLORS.surfaceCreamWarm },
          ]}
        >
          {caption}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.statValue,
            accented && { color: ARCILLA_COLORS.contentInverse },
          ]}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Warm amber clay progress track (`progressFillStart` over `progressTrack`). */
export function ArcillaProgressBar({
  ratio,
  label,
}: {
  readonly ratio: number;
  readonly label?: string;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      accessibilityLabel={label}
      style={styles.progressTrack}
    >
      <View style={[styles.progressFill, { width: `${clamped * 100}%` }]} />
    </View>
  );
}

/** Sunken brown-clay bottom tray enclosure (`trayRadius: 25`). */
export function ArcillaTrayFrame({
  title,
  children,
  style,
}: {
  readonly title?: string;
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.trayOuter, style]}>
      {title !== undefined ? (
        <Text style={styles.trayTitle}>{title}</Text>
      ) : null}
      <View style={styles.trayInner}>{children}</View>
    </View>
  );
}

/** Primary terracotta or cream clay button obeying `minimumTouchTarget` (`44 dp`). */
export function ArcillaButton({
  label,
  onPress,
  tone = 'primary',
  accentColor,
  disabled = false,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityState,
  leading,
  trailing,
  style,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly tone?: 'primary' | 'cream' | 'dark';
  readonly accentColor?: string;
  readonly disabled?: boolean;
  readonly accessibilityRole?: 'button' | 'radio';
  readonly accessibilityLabel?: string;
  readonly accessibilityState?: {
    readonly disabled?: boolean;
    readonly checked?: boolean;
    readonly selected?: boolean;
  };
  readonly leading?: string;
  readonly trailing?: string;
  readonly style?: StyleProp<ViewStyle>;
}) {
  const background =
    tone === 'cream'
      ? ARCILLA_COLORS.controlFaceTop
      : tone === 'dark'
        ? ARCILLA_COLORS.cardDarkClay
        : (accentColor ?? ARCILLA_COLORS.primaryPillStart);
  const border =
    tone === 'cream'
      ? ARCILLA_COLORS.controlEdge
      : ARCILLA_COLORS.cardDarkClayBorder;
  const textColor =
    tone === 'cream'
      ? ARCILLA_COLORS.contentPrimary
      : ARCILLA_COLORS.contentInverse;

  return (
    <ArcillaPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={accessibilityState ?? { disabled }}
      disabled={disabled}
      onPress={onPress}
      elevated
      style={[
        styles.buttonBase,
        { backgroundColor: background, borderColor: border },
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      {leading !== undefined && (
        <Text
          accessible={false}
          style={[styles.buttonLabel, { color: textColor }]}
        >
          {leading}
        </Text>
      )}
      <Text style={[styles.buttonLabel, { color: textColor }]}>{label}</Text>
      {trailing !== undefined ? (
        <Text
          accessible={false}
          style={[styles.buttonLabel, { color: textColor }]}
        >
          {trailing}
        </Text>
      ) : null}
    </ArcillaPressable>
  );
}

/** Compact bottom-center restart button (`52x47`, `radius 17`, `DESIGN-TOKENS`). */
export function ArcillaRestartButton({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <View style={styles.restartWrap}>
      <ArcillaPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        elevated
        style={styles.restartButton}
      >
        <Text accessible={false} style={styles.restartGlyph}>
          ↺
        </Text>
      </ArcillaPressable>
      <Text style={styles.restartCaption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  headerSide: {
    width: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  iconButton: {
    width: ARCILLA_GEOMETRY.minimumTouchTarget,
    height: ARCILLA_GEOMETRY.minimumTouchTarget,
    borderRadius: 15,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: ARCILLA_COLORS.controlEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: { width: 22, height: 22 },
  iconButtonGlyph: {
    fontSize: 19,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  buttonPressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.92,
  },
  wordmarkWrap: {
    alignItems: 'center',
  },
  wordmarkPrefixPill: {
    backgroundColor: ARCILLA_COLORS.badgeDark,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.badgeBorder,
    paddingHorizontal: 10,
    paddingVertical: 1,
    borderRadius: 999,
    marginBottom: -6,
    zIndex: 2,
  },
  wordmarkPrefixText: {
    color: ARCILLA_COLORS.goldStar,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  wordmarkBanner: {
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 5,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 4,
    minWidth: 128,
    alignItems: 'center',
  },
  wordmarkBannerCompact: {
    paddingHorizontal: 16,
    paddingTop: 5,
    paddingBottom: 4,
    minWidth: 104,
  },
  wordmarkText: {
    color: ARCILLA_COLORS.headingFace,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.4,
    textShadowColor: ARCILLA_COLORS.headingEdge,
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
  },
  wordmarkTextCompact: {
    fontSize: 18,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderRadius: ARCILLA_GEOMETRY.statRadius,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 42,
  },
  statBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statBadgeGlyph: {
    fontSize: 13,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  statText: {
    flexShrink: 1,
  },
  statCaption: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: ARCILLA_COLORS.contentSecondary,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 11,
    borderRadius: 999,
    backgroundColor: ARCILLA_COLORS.progressTrack,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: ARCILLA_COLORS.progressFillStart,
  },
  trayOuter: {
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderRadius: ARCILLA_GEOMETRY.trayRadius,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: ARCILLA_COLORS.trayRimBottom,
    paddingHorizontal: 12,
    paddingTop: 7,
    paddingBottom: 10,
  },
  trayTitle: {
    color: ARCILLA_COLORS.contentInverse,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  trayInner: {
    borderRadius: ARCILLA_GEOMETRY.trayRadius - 8,
    backgroundColor: ARCILLA_COLORS.trayInset,
    padding: 6,
  },
  buttonBase: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  restartWrap: {
    alignItems: 'center',
    gap: 2,
  },
  restartButton: {
    width: ARCILLA_GEOMETRY.restartWidth,
    height: ARCILLA_GEOMETRY.restartHeight,
    borderRadius: ARCILLA_GEOMETRY.restartRadius,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: ARCILLA_COLORS.controlEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restartGlyph: {
    fontSize: 21,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  restartCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
});
