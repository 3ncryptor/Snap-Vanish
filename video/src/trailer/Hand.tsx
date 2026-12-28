import type { FC } from 'react';

type Point = readonly [number, number];
/** Five fingers, thumb first. Each is where it bends and where it ends, with the wrist at 0, 0 and up being negative. */
type Pose = readonly (readonly [Point, Point])[];
export type PoseName = 'open' | 'pinch' | 'snapped' | 'fist';

const BASES: readonly Point[] = [[-27, -22], [-27, -70], [-8, -77], [12, -74], [30, -64]];
const POSES: Record<PoseName, Pose> = {
  open: [[[-58, -34], [-80, -70]], [[-34, -108], [-42, -146]], [[-8, -120], [-9, -162]], [[16, -112], [23, -150]], [[40, -92], [54, -122]]],
  pinch: [[[-70, -58], [-40, -108]], [[-34, -120], [-52, -156]], [[2, -138], [-28, -116]], [[26, -122], [22, -86]], [[46, -102], [40, -70]]],
  snapped: [[[-62, -52], [-78, -98]], [[-40, -112], [-62, -146]], [[4, -118], [-2, -56]], [[24, -112], [18, -56]], [[44, -92], [36, -50]]],
  fist: [[[-48, -52], [-8, -58]], [[-34, -108], [-26, -58]], [[-8, -118], [-6, -56]], [[16, -112], [13, -56]], [[38, -94], [31, -50]]],
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface ArmProps {
  /** Which shoulder it grows from: -1 left of the picture, 1 right. */
  readonly side: -1 | 1;
  readonly wrist: Point;
  readonly turn?: number;
  readonly from?: PoseName;
  readonly to?: PoseName;
  readonly blend?: number;
  readonly size?: number;
}

export const Arm: FC<ArmProps & { readonly skin: string; readonly shade: string; readonly sleeve: string; readonly cuff: string }> = ({ side, wrist: [x, y], turn = 0, from = 'open', to = from, blend = 0, size = 1, skin, shade, sleeve, cuff }) => {
  const elbow: Point = [side * 215 + (x - side * 170) * 0.55, Math.max(y + 120, 235)];
  const fingers = POSES[from].map(([bend, tip], i) => {
    const [bend2, tip2] = POSES[to][i];
    const p = (a: Point, b: Point): string => `${mix(a[0], b[0], blend)} ${mix(a[1], b[1], blend)}`;
    return `M${BASES[i].join(' ')} Q${p(bend, bend2)} ${p(tip, tip2)}`;
  });
  const order = [3, 4, 1, 2, 0];
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${side * 142} 205 Q${elbow.join(' ')} ${x} ${y + 24}`} stroke={sleeve} strokeWidth={74} />
      <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${-side * size * -1} ${size})`}>
        <path d="M0 34 L0 6" stroke={cuff} strokeWidth={72} strokeLinecap="butt" />
        <path d="M0 6 L0 -22" stroke={skin} strokeWidth={46} />
        <rect x={-39} y={-82} width={80} height={84} rx={28} fill={skin} />
        {order.map((i) => (
          <g key={i}>
            <path d={fingers[i]} stroke={shade} strokeWidth={i === 0 ? 29 : 26} />
            <path d={fingers[i]} stroke={skin} strokeWidth={i === 0 ? 23 : 20} />
          </g>
        ))}
      </g>
    </g>
  );
};
