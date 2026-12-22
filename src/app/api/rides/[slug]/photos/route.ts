import { z } from "zod";
import { cardPhoto } from "@/lib/rides";
import { rideGallery } from "@/server/services/rideService";

/*
 * A famous ride's whole gallery, as its card shows it (useRideGallery): ride lists send only each
 * gallery's first photo, and the rest load here when the rider turns to them. Built on the first
 * request and cached for a day, like the ride pages: our own Commons links, never Google's.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

/** None built ahead: each gallery on its first request. */
export function generateStaticParams() {
  return [];
}

const slugSchema = z.string().regex(/^[a-z0-9-]{3,100}$/);

/** GET -> { photos: RidePhoto[] } (without the large versions); [] for a ride without a gallery. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = slugSchema.safeParse((await params).slug);
  if (!slug.success) return Response.json({ photos: [] }, { status: 404 });
  // A database error throws, so it is answered 500 and not cached.
  const photos = await rideGallery(slug.data);
  return Response.json({ photos: photos.map(cardPhoto) });
}
