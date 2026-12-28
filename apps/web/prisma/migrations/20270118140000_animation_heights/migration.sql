-- The worker saved the height of an animation divided by its number of frames
-- (#478): a 640x480 GIF with 10 frames as 640x48. Its renditions have the right
-- shape, so the height follows from the saved width and the widest rendition.
--
-- Only post photos can be animated, and only GIF and WebP. An animation has two
-- frames or more, so its saved height is at most half of the real one (one pixel
-- more allows for rounding). Still photos don't match and stay as they are.
UPDATE "Media" AS m
SET "height" = r."height"
FROM (
  SELECT DISTINCT ON (s."id") s."id",
    GREATEST(1, ROUND(s."width" * (v.value ->> 'height')::numeric / (v.value ->> 'width')::numeric))::integer AS "height"
  FROM "Media" AS s, jsonb_each(CASE WHEN jsonb_typeof(s."variants") = 'object' THEN s."variants" ELSE '{}' END) AS v
  WHERE s."purpose" = 'POST_IMAGE' AND s."detectedMime" IN ('image/gif', 'image/webp')
    AND (v.value ->> 'width')::integer > 0
  ORDER BY s."id", (v.value ->> 'width')::integer DESC
) AS r
WHERE m."id" = r."id" AND m."height" * 2 <= r."height" + 1;

-- The records of deleted photos copied the wrong height. Nothing else in them changes.
UPDATE "MediaEvidence" AS m
SET "height" = r."height"
FROM (
  SELECT DISTINCT ON (s."id") s."id",
    GREATEST(1, ROUND(s."width" * (v.value ->> 'height')::numeric / (v.value ->> 'width')::numeric))::integer AS "height"
  FROM "MediaEvidence" AS s, jsonb_each(CASE WHEN jsonb_typeof(s."variants") = 'object' THEN s."variants" ELSE '{}' END) AS v
  WHERE s."purpose" = 'POST_IMAGE' AND s."detectedMime" IN ('image/gif', 'image/webp')
    AND (v.value ->> 'width')::integer > 0
  ORDER BY s."id", (v.value ->> 'width')::integer DESC
) AS r
WHERE m."id" = r."id" AND m."height" * 2 <= r."height" + 1;
