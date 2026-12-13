import type { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ArcillaGameTitle,
  ArcillaHeader,
  ArcillaIconButton,
} from './ArcillaChrome';
import { GameHeaderActions } from './GamePauseLayer';

// Keep the title and back button mounted while the game replaces the loading card.
export function GameHeader({
  gameId,
  title,
  navigation,
  controls,
}: {
  readonly gameId: string;
  readonly title: string;
  readonly navigation: GameScreenProps['navigation'];
  readonly controls?: GameSessionControls;
}) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  return (
    <ArcillaHeader
      sideWidth={96}
      left={
        navigation.canGoBack() ? (
          <ArcillaIconButton
            icon="‹"
            label={copy.back}
            onPress={() => navigation.goBack()}
          />
        ) : undefined
      }
      center={<ArcillaGameTitle gameId={gameId} title={title} />}
      right={
        controls ? (
          <GameHeaderActions controls={controls} navigation={navigation} />
        ) : (
          <ArcillaIconButton
            icon="settings"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        )
      }
    />
  );
}
