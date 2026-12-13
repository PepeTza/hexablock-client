import { useCallback } from 'react';
import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../navigation/routes';
import { useLanguage } from '../i18n/LanguageContext';
import { useServices } from '../services/ServicesContext';
import { GameResultView } from './GameResultView';

const STAR_CUES = ['star-one', 'star-two', 'star-three'] as const;

type GameResultScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'GameResult'
>;

/**
 * Container screen for victory and defeat results: maps `FinishGameOutput`
 * via `GameResultPresenter` and translates player choices into navigation
 * actions (RF-16, CU-07).
 */
export function GameResultScreen({ navigation, route }: GameResultScreenProps) {
  return (
    <GameResultContent navigation={navigation} resultInput={route.params} />
  );
}

export function GameResultContent({
  navigation,
  resultInput,
  onRetrySave,
  onStartGame,
}: {
  readonly navigation: Pick<
    GameResultScreenProps['navigation'],
    'navigate' | 'replace' | 'isFocused'
  >;
  readonly resultInput: GameResultInput;
  readonly onRetrySave?: () => void;
  readonly onStartGame?: (levelId: string | null) => void;
}) {
  const { gameResult, audioPlayer } = useServices();
  const playStar = useCallback(
    (index: number) => {
      const cue = STAR_CUES[index];
      if (cue && navigation.isFocused()) audioPlayer.playEffect(cue);
    },
    [audioPlayer, navigation],
  );
  // Read so a language change redraws the result in the new language.
  useLanguage();
  const viewModel = gameResult.present(resultInput);
  const { gameId, variantName, levelId } = resultInput;

  const startGame =
    onStartGame ??
    ((targetLevel: string | null) => {
      navigation.replace('Variant', {
        gameId,
        name: variantName,
        levelId: targetLevel,
      });
    });

  return (
    <GameResultView
      viewModel={viewModel}
      gameId={gameId}
      stars={resultInput.result.stars}
      score={resultInput.result.score}
      onStarRevealed={playStar}
      onRetry={() => startGame(levelId)}
      onNextLevel={startGame}
      onBackToMenu={() => navigation.navigate('Home')}
      onOpenLeaderboard={() =>
        navigation.navigate('Leaderboard', { gameId, levelId })
      }
      onRetrySave={onRetrySave}
    />
  );
}
