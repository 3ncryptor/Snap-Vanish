import type { FC } from 'react';
import { Composition, Still } from 'remotion';
import { Film, Sheet } from './Film';
import { Logo } from './scenes/Ending';
import { Talk } from './scenes/Talk';
import { H, W } from './style';
import { AT, FPS } from './timing';

const TalkFrame: FC = () => <Sheet><Talk /></Sheet>;
const LogoFrame: FC = () => <Sheet><Logo /></Sheet>;

/** The two frames are rendered first, into public/, because the film turns them to dust. */
export const Root: FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={AT.end} fps={FPS} width={W} height={H} />
    <Composition id="TalkFrame" component={TalkFrame} durationInFrames={AT.end} fps={FPS} width={W} height={H} />
    <Still id="LogoFrame" component={LogoFrame} width={W} height={H} />
  </>
);
