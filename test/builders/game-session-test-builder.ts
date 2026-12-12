/**
 * What the presenter and composition-root tests still read of the old game
 * session builder: the clock, the app's activity and the recording end of
 * game, all in `fakes/`. The adapters and frameworks migrations remove it.
 */

export { FakeClock } from './fakes/fake-clock';

export { FakeAppActivity } from './fakes/fake-app-activity';

export { RecordingFinishGame } from './fakes/recording-finish-game';
