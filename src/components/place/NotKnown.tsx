import { translate, type Lang } from "@/lib/i18n";

/** Shown for an empty guide field: the spec asks to say so rather than hide the field. */
export function NotKnown({ lang = "en" }: { lang?: Lang }) {
  return (
    <span className="text-stone-500 italic dark:text-stone-400">
      {translate(lang, "pd.notKnown")}
    </span>
  );
}
