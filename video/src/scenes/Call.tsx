import type { FC } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BOTH, H, ramp, W } from '../style';

const GAP = 18;
const BAR = 104;
const TILE_W = (W - GAP * 4) / 3;
const TILE_H = (H - BAR - GAP * 4) / 3;
const OTHERS = [['Dana', '#7a5c3e'], ['Marcus', '#3f5f6b'], ['Priya', '#6b4a63'], ['Tom', '#4c6148'], ['Ines', '#7b4a42'], ['Kenji', '#4a4f73'], ['Olu', '#6a6340'], ['Host', '#555558']] as const;
/** The middle tile, where she sits, has the shape of a camera picture so that the push into it ends on a full frame. */
const FACE_H = TILE_H;
const FACE_W = (FACE_H * 16) / 9;
const FACE_X = W / 2;
const FACE_Y = GAP * 2 + TILE_H * 1.5;
const FILL = W / FACE_W;

const Clock: FC<{ readonly minutes: number }> = ({ minutes }) => {
  const seconds = Math.floor(minutes * 60);
  return <>{[seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')}</>;
};

interface CallProps {
  readonly picture: string;
  /** How far the camera has moved into her tile: 0 the whole call, 1 only her. */
  readonly push: number;
  readonly minutes: number;
  readonly speaker: number;
  readonly caption?: string;
}

export const Call: FC<CallProps> = ({ picture, push, minutes, speaker, caption }) => {
  const scale = Math.exp(Math.log(FILL) * push);
  const [x, y] = [W / 2 - FACE_X, (H / 2 - FACE_Y) * push];
  const calm = 1 - ramp(push, 0.75, 1, 0, 1, (t) => t);
  return (
    <AbsoluteFill style={{ background: '#101012' }}>
      <AbsoluteFill style={{ transformOrigin: `${FACE_X}px ${FACE_Y}px`, transform: `translate(${x}px, ${y}px) scale(${scale})` }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((place) => {
          const [column, row] = [place % 3, Math.floor(place / 3)];
          const box = { position: 'absolute', left: GAP + column * (TILE_W + GAP), top: GAP + row * (TILE_H + GAP), width: TILE_W, height: TILE_H } as const;
          if (place === 4) {
            return (
              <div key={place} style={{ ...box, background: '#1a1a1d', borderRadius: 14 * calm, overflow: 'hidden' }}>
                <Img src={staticFile(picture)} style={{ position: 'absolute', left: (TILE_W - FACE_W) / 2, top: 0, width: FACE_W, height: FACE_H }} />
              </div>
            );
          }
          const [name, color] = OTHERS[place > 4 ? place - 1 : place];
          return (
            <div key={place} style={{ ...box, background: '#1d1d20', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: speaker === place ? 'inset 0 0 0 5px #7fb2ff' : undefined }}>
              <div style={{ width: 116, height: 116, borderRadius: 58, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 52, fontWeight: 500 }}>{name[0]}</div>
              <span style={{ position: 'absolute', left: 20, bottom: 16, fontSize: 25, color: 'rgba(245,244,242,0.75)' }}>{name}</span>
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <span style={{ position: 'absolute', left: 34, fontSize: 34, fontVariantNumeric: 'tabular-nums' }}><Clock minutes={minutes} /></span>
          {['#2c2c30', '#2c2c30', '#2c2c30', '#d8433b'].map((color, i) => <div key={i} style={{ width: i === 3 ? 92 : 62, height: 62, borderRadius: 31, background: color }} />)}
        </div>
      </AbsoluteFill>
      {caption && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150, textAlign: 'center' }}>
          <span style={{ fontSize: 60, fontWeight: 550, padding: '18px 34px', borderRadius: 16, background: 'rgba(0,0,0,0.78)' }}>{caption}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** The opening: a call that will not end. */
export const EndlessCall: FC = () => {
  const frame = useCurrentFrame();
  const push = ramp(frame, 0, 225, 0, 0.42, (t) => t * t) + ramp(frame, 205, 262, 0, 0.58, BOTH);
  const minutes = 47 + 0.02 * frame + 118 * ramp(frame, 20, 225, 0, 1, (t) => t ** 2.6);
  return <Call picture="person.jpg" push={push} minutes={minutes} speaker={[0, 7, 2, 5, 3, 8, 1, 6][Math.floor(frame / 24) % 8]} />;
};
