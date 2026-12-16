import { ContributeView, contributeMetadata } from "./view";

export const metadata = contributeMetadata("en");

export default function ContributePage() {
  return <ContributeView lang="en" />;
}
