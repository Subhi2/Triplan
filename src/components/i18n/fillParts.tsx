import { Fragment, type ReactNode } from "react";

/**
 * A translated sentence with markup dropped into its {slots}, so a link or a styled number can
 * sit anywhere the language puts it: fillParts(t("grp.hostedBy"), { host: <b>…</b> }). Pass the
 * text with its slots left in (translate leaves a {name} it was given no value for). No hooks, so
 * server pages use it too.
 */
export function fillParts(text: string, parts: Record<string, ReactNode>): ReactNode[] {
  return text
    .split(/\{(\w+)\}/)
    .map((piece, i) =>
      i % 2 === 1 ? <Fragment key={i}>{parts[piece] ?? `{${piece}}`}</Fragment> : piece,
    );
}
