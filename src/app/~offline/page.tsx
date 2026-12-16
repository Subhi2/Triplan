import type { Metadata } from "next";
import { OfflineContent } from "@/components/info/LostPages";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Offline · ${SITE_NAME}`,
  robots: { index: false, follow: false },
};

/**
 * Shown by the service worker for a page it cannot load without a connection (src/app/sw.ts):
 * often on a ghat with no signal. Cached once for everyone: English, then the rider's language.
 */
export default function OfflinePage() {
  return <OfflineContent />;
}
