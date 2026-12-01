/**
 * Status bar text colour per costume. Only packs that exist can be chosen (see packs.ts);
 * prism and christmas are listed so adding their pack needs no change here.
 */
export const COSTUME_COLOURS: Readonly<Record<string, string>> = {
  coven: '#8a63d2',
  prism: '#00e5ff',
  christmas: '#c8102e',
};

/** Colour used for a costume that has no entry above. */
export const FALLBACK_COLOUR = '#8a63d2';

export function costumeColour(id: string): string {
  return COSTUME_COLOURS[id] ?? FALLBACK_COLOUR;
}
