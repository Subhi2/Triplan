import { AboutView, aboutMetadata } from "./view";

// The numbers are refreshed at most hourly.
export const revalidate = 3600;

export const metadata = aboutMetadata("en");

export default function AboutPage() {
  return <AboutView lang="en" />;
}
