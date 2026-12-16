import { revalidatePath } from "next/cache";
import { langCopies } from "@/lib/langs";

/** Refreshes a static content page and its copy in every language (G12). */
export function revalidatePage(path: string): void {
  for (const p of langCopies(path)) revalidatePath(p);
}
