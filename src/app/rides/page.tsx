import { RidesView, ridesMetadata } from "./view";

// The list changes only when the rides are seeded again.
export const revalidate = 86400;

export const metadata = ridesMetadata("en");

export default function RidesPage() {
  return <RidesView lang="en" />;
}
