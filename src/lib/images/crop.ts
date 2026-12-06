// Pure helpers for composing crop/rotate edits in the browser.
// All crops are fractions (0–1) of the ROTATED original image.
// (Imported with a .ts extension by tests run with Node's type stripping.)

export type Crop = { x: number; y: number; w: number; h: number };
export type Rotation = 0 | 90 | 180 | 270;
export type EditState = { rotate: Rotation; crop: Crop | null };

const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round = (n: number) => Math.round(n * 10000) / 10000;

function normalize(c: Crop): Crop | null {
  const x = clamp01(round(c.x));
  const y = clamp01(round(c.y));
  const w = round(Math.min(c.w, 1 - x));
  const h = round(Math.min(c.h, 1 - y));
  // A crop covering (almost) the whole image is no crop at all.
  if (x < 0.001 && y < 0.001 && w > 0.999 && h > 0.999) return null;
  return { x, y, w, h };
}

/**
 * The user selected `selection` (fractions of the image they currently see,
 * which is already cropped). Convert it into a crop of the rotated original.
 */
export function composeCrop(current: EditState, selection: Crop): EditState {
  const c = current.crop ?? FULL;
  return {
    rotate: current.rotate,
    crop: normalize({
      x: c.x + selection.x * c.w,
      y: c.y + selection.y * c.h,
      w: selection.w * c.w,
      h: selection.h * c.h,
    }),
  };
}

/** Rotate 90° clockwise (or counter-clockwise) and carry the crop along. */
export function rotateEdit(current: EditState, clockwise: boolean): EditState {
  const rotate = ((current.rotate + (clockwise ? 90 : 270)) % 360) as Rotation;
  const c = current.crop;
  if (!c) return { rotate, crop: null };
  const crop = clockwise
    ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w }
    : { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w };
  return { rotate, crop: normalize(crop) };
}
