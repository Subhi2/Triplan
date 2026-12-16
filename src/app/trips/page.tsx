import { TripsView, tripsMetadata } from "./view";

export const metadata = tripsMetadata("en");

export default function TripsPage() {
  return <TripsView lang="en" />;
}
