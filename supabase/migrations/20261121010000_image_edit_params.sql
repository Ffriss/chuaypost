-- Phase 4: remember how each display image was derived from its original,
-- so every edit is re-applied to the untouched original (no quality loss,
-- "reset to original" always possible).
-- Shape: { "rotate": 0|90|180|270, "crop": { "x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1 } | null }
-- Crop values are fractions of the rotated original.
alter table public.product_images
  add column edit_params jsonb not null default '{}'::jsonb;
