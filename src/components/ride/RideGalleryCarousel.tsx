"use client";

import { useCallback, useRef, useState } from "react";
import type { LngLat } from "@/lib/geo";
import { cardPhotosSchema, type GalleryPreview, type RidePhoto } from "@/lib/rides";
import { RideCarousel } from "./RideCarousel";

/**
 * A ride card's carousel in a list (Famous rides, the bucket list, "Try a famous ride"): it starts
 * with the gallery's first photo (GalleryPreview) and fetches the rest once, from our own cached
 * /api/rides/[slug]/photos, when the rider points at, swipes or turns it. If that fails the card
 * keeps its first photo and tries again on the next turn.
 */
export function RideGalleryCarousel({
  slug,
  preview,
  line,
  size = "card",
  swipe,
  linkCredit,
}: {
  slug: string;
  preview: GalleryPreview | undefined;
  line: LngLat[];
  size?: "compact" | "card";
  swipe?: boolean;
  linkCredit?: boolean;
}) {
  const [photos, setPhotos] = useState<RidePhoto[]>(preview ? [preview.first] : []);
  const asked = useRef(false);
  const total = preview?.count ?? 0;

  const more = useCallback(() => {
    if (asked.current || photos.length >= total) return;
    asked.current = true;
    fetch(`/api/rides/${encodeURIComponent(slug)}/photos`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: unknown) => {
        const all = cardPhotosSchema.parse(body).photos;
        if (all.length > 0) setPhotos(all);
      })
      .catch(() => {
        asked.current = false;
      });
  }, [slug, photos.length, total]);

  return (
    <RideCarousel
      photos={photos}
      total={total}
      onMore={more}
      line={line}
      size={size}
      swipe={swipe}
      linkCredit={linkCredit}
    />
  );
}
