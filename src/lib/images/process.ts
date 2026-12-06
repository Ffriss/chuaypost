import "server-only";
import sharp from "sharp";
import type { EditParams } from "@/lib/validation/image";

// Refuse "decompression bombs": tiny files that expand to huge pixel counts.
const LIMIT_INPUT_PIXELS = 60_000_000; // ~ 7700 x 7700
const DISPLAY_MAX_SIDE = 2048;
const FORMAT_TO_MIME: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Checks the file really is a supported image by decoding its header
 * (magic bytes), not by trusting the extension or the browser's MIME type.
 */
export async function detectImageMime(buffer: Buffer): Promise<string | null> {
  try {
    const meta = await sharp(buffer, {
      limitInputPixels: LIMIT_INPUT_PIXELS,
    }).metadata();
    return (meta.format && FORMAT_TO_MIME[meta.format]) ?? null;
  } catch {
    return null;
  }
}

/**
 * Builds the display version from the ORIGINAL file:
 * 1. auto-orient from EXIF, then drop all metadata (EXIF/GPS is not copied)
 * 2. apply the user's rotation and crop
 * 3. shrink to max 2048px and encode as WebP
 * No color, brightness or saturation changes — the garment must look real.
 */
export async function renderDisplayImage(original: Buffer, edits: EditParams) {
  const opts = { limitInputPixels: LIMIT_INPUT_PIXELS };

  // Step 1: EXIF orientation. toBuffer() without withMetadata() strips metadata.
  let working = await sharp(original, opts).rotate().toBuffer();

  // Step 2a: user rotation (sharp allows one rotate per pipeline, so separate).
  if (edits.rotate !== 0) {
    working = await sharp(working, opts).rotate(edits.rotate).toBuffer();
  }

  let pipeline = sharp(working, opts);

  // Step 2b: crop, converting fractions into pixels of the rotated image.
  if (edits.crop) {
    const { width = 0, height = 0 } = await sharp(working, opts).metadata();
    const left = Math.round(edits.crop.x * width);
    const top = Math.round(edits.crop.y * height);
    pipeline = pipeline.extract({
      left,
      top,
      width: Math.max(
        1,
        Math.min(width - left, Math.round(edits.crop.w * width)),
      ),
      height: Math.max(
        1,
        Math.min(height - top, Math.round(edits.crop.h * height)),
      ),
    });
  }

  // Step 3: size + format.
  const { data, info } = await pipeline
    .resize({
      width: DISPLAY_MAX_SIDE,
      height: DISPLAY_MAX_SIDE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 88 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
    size: info.size,
  };
}

/** Smaller JPEG copy for sending to the AI (cheaper, faster). */
export async function renderAiImage(display: Buffer) {
  return sharp(display, { limitInputPixels: LIMIT_INPUT_PIXELS })
    .resize({
      width: 1024,
      height: 1024,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 82 })
    .toBuffer();
}

/** Full-size JPEG for uploading to Facebook (widest format support). */
export async function renderFacebookImage(display: Buffer) {
  return sharp(display, { limitInputPixels: LIMIT_INPUT_PIXELS })
    .jpeg({ quality: 92 })
    .toBuffer();
}
