// Two columns on a wide window (an open iPhone Duo held wide, an iPad on its side): the portal stays on the left and what is
// opened from it shows on the right. The website's own pages keep the whole width. Pure, no React Native import.
export const SPLIT_AT = 860;
type Insets = { left: number; right: number };
/** The left column's width, or 0 when the window shows one column. `width` is the window's, the sides that stay free are taken off. */
export function sideWidth(width: number, i: Insets, portal: string): number {
  const room = width - i.left - i.right;
  return portal === 'site' || room < SPLIT_AT ? 0 : room >= 1100 ? 400 : 340;
}

// Where the last touch was: a page opened from the left column takes the place of the one on the right, a link inside the
// right column goes one step deeper.
let left = false;
export const touched = (inLeft: boolean) => { left = inLeft; };
export const fromLeft = () => left;

/** On an iPhone or iPad a scrolling page runs under the home bar and the page itself keeps its last line clear (kit 0.70.2).
 * The chat has its buttons fixed at the bottom and the home page draws its own scene, so those two stay above it. */
export const underHomeBar = (platform: string, path: string) => platform === 'ios' && !['/', '/chat'].includes(path.split(/[?#]/)[0]!);
