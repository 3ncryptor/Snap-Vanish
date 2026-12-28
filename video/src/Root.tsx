import type { FC } from 'react';
import { Composition, Still } from 'remotion';
import { H, W } from './style';
import { CastSheet } from './trailer/CastSheet';
import { TrailerLogo } from './trailer/Titles';
import { Trailer } from './trailer/Trailer';
import { T } from './trailer/when';

const FPS = 30;

/** TrailerLogo is rendered first, into public/, because the trailer builds it out of dust. */
export const Root: FC = () => (
  <>
    <Composition id="Trailer" component={Trailer} durationInFrames={T.end} fps={FPS} width={W} height={H} />
    <Still id="TrailerLogo" component={TrailerLogo} width={W} height={H} />
    <Still id="Cast" component={CastSheet} width={W} height={H} />
  </>
);
