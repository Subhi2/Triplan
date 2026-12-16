"use client";

import { useEffect } from "react";
import { ErrorContent } from "@/components/info/LostPages";

/** Something broke while showing a page: say so plainly and offer a retry. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return <ErrorContent digest={error.digest} reset={reset} />;
}
