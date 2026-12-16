import { NewClubView, newClubMetadata } from "./view";

export const metadata = newClubMetadata("en");

export default function NewClubPage() {
  return <NewClubView lang="en" />;
}
