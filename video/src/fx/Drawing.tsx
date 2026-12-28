import type { CSSProperties, FC } from 'react';
import { useLayoutEffect, useRef } from 'react';
import { useCurrentFrame } from 'remotion';

interface DrawingProps {
  readonly width: number;
  readonly height: number;
  readonly draw: (context: CanvasRenderingContext2D, frame: number) => void;
  readonly style?: CSSProperties;
}

/** A canvas over the whole picture that is drawn afresh for every frame. */
export const Drawing: FC<DrawingProps> = ({ width, height, draw, style }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width, height);
    draw(context, frame);
  }, [draw, frame, height, width]);
  return <canvas ref={canvas} width={width} height={height} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', ...style }} />;
};
