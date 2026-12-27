/** Every realm has its own lettering, which goes with its name. The game itself keeps the first. They all have to be heavy enough to read at the size of a name tag.
    Alfa Slab One is in twice so that no other realm changed its lettering when a thinner face came out. */
const FACES = ["Archivo Black", "Alfa Slab One", "Russo One", "Alfa Slab One", "Titan One", "Darker Grotesque"];

/** As a font family, for a page or for a canvas. */
export function lettering(name: string): string {
  let n = 0;
  for (const ch of name) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return `"${FACES[n % FACES.length]}", "Archivo Black", "Arial Black", sans-serif`;
}
/** Hands it to everything inside an element. */
export const lettered = (name: string) => ({ "--font-display": lettering(name) });
