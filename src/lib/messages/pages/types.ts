/**
 * A draft of one area's words (src/lib/messages/pages/*.ts) in another language: every key the
 * English has, no more. The drafts are written by AI and not yet checked by native speakers (G12).
 */
export type Draft<E extends Record<string, string>> = { [K in keyof E]: string };
