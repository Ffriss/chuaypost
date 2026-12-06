import assert from "node:assert/strict";
import { test } from "node:test";
import { composeCrop, rotateEdit } from "./crop.ts";

test("selecting the left half of an uncropped image", () => {
  const result = composeCrop(
    { rotate: 0, crop: null },
    { x: 0, y: 0, w: 0.5, h: 1 },
  );
  assert.deepEqual(result, { rotate: 0, crop: { x: 0, y: 0, w: 0.5, h: 1 } });
});

test("cropping an already-cropped image composes the crops", () => {
  const result = composeCrop(
    { rotate: 0, crop: { x: 0.5, y: 0, w: 0.5, h: 1 } },
    { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  );
  assert.deepEqual(result.crop, { x: 0.75, y: 0.5, w: 0.25, h: 0.5 });
});

test("selecting the whole image means no crop", () => {
  const result = composeCrop(
    { rotate: 90, crop: null },
    { x: 0, y: 0, w: 1, h: 1 },
  );
  assert.deepEqual(result, { rotate: 90, crop: null });
});

test("rotating clockwise moves a top-left crop to the top-right", () => {
  const result = rotateEdit(
    { rotate: 0, crop: { x: 0, y: 0, w: 0.5, h: 0.25 } },
    true,
  );
  assert.deepEqual(result, {
    rotate: 90,
    crop: { x: 0.75, y: 0, w: 0.25, h: 0.5 },
  });
});

test("four clockwise rotations return to the start", () => {
  let state = {
    rotate: 0 as const,
    crop: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
  } as Parameters<typeof rotateEdit>[0];
  for (let i = 0; i < 4; i++) state = rotateEdit(state, true);
  assert.deepEqual(state, {
    rotate: 0,
    crop: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
  });
});

test("clockwise then counter-clockwise is a no-op", () => {
  const start = {
    rotate: 180 as const,
    crop: { x: 0.2, y: 0.1, w: 0.5, h: 0.6 },
  };
  assert.deepEqual(rotateEdit(rotateEdit(start, true), false), start);
});
