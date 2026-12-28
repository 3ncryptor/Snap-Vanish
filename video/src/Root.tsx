import type { FC } from 'react';
import { Composition } from 'remotion';
import { Brand, BRAND_FRAMES } from './Brand';

export const Root: FC = () => <Composition id="Brand" component={Brand} durationInFrames={BRAND_FRAMES} fps={30} width={1280} height={720} />;
