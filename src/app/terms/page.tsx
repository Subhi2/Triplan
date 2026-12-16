import { TermsView, termsMetadata } from "./view";

export const metadata = termsMetadata("en");

export default function TermsPage() {
  return <TermsView lang="en" />;
}
