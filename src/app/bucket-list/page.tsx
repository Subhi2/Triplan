import { BucketListView, bucketListMetadata } from "./view";

// The ride list changes only when rides are seeded; each rider's marks load in the browser.
export const revalidate = 86400;

export const metadata = bucketListMetadata("en");

export default function BucketListPage() {
  return <BucketListView lang="en" />;
}
