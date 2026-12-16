import { BucketListView, bucketListMetadata } from "@/app/bucket-list/view";
import { parseLang } from "@/lib/langs";

// As the English page: the ride list changes only when rides are seeded.
export const revalidate = 86400;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return bucketListMetadata(parseLang((await params).lang));
}

export default async function BucketListPage({ params }: Props) {
  return <BucketListView lang={parseLang((await params).lang)} />;
}
