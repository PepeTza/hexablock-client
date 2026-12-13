/**
 * What `composition-root.test.ts` still reads of the old game session
 * builder: the clock, the app's activity and the recording end of game, all
 * in `fakes/`. The frameworks migration removes it.
 */

export { FakeClock } from './fakes/fake-clock';

export { FakeAppActivity } from './fakes/fake-app-activity';

export { RecordingFinishGame } from './fakes/recording-finish-game';
