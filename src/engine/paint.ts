import type { FillImage } from '../shared/protocol';
import { bleedEdges } from './bleed';
import { removeInventions } from './guard';

/** Runs the model on planar RGB and a mask that is 0 where it should paint. Returns planar RGB. */
export type PaintModel = (image: Uint8Array, mask: Uint8Array, width: number, height: number) => Promise<Uint8Array>;

/** Paints the unknown part (alpha 0) of a picture of the room. */
export async function paintRoom(plate: FillImage, model: PaintModel): Promise<FillImage> {
  const { width, height, rgba } = plate;
  const pixels = width * height;
  const start = bleedEdges(plate);
  const image = new Uint8Array(pixels * 3);
  const mask = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) {
    for (let c = 0; c < 3; c++) image[c * pixels + i] = start[i * 4 + c];
    mask[i] = rgba[i * 4 + 3] > 127 ? 255 : 0;
  }
  const answer = await model(image, mask, width, height);
  const painted = new Uint8Array(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    for (let c = 0; c < 3; c++) painted[i * 4 + c] = answer[c * pixels + i];
    painted[i * 4 + 3] = 255;
  }
  return { width, height, rgba: removeInventions(plate, start, painted) };
}
