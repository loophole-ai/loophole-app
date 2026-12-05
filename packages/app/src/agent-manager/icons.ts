import { registerIcons } from "@opencode/ui/icons/registry"

/** Artwork the agent manager draws that the shared icon catalog does not have. */
const ICONS: Record<string, { viewBox: string; body: string }> = {
  "layers": {
    viewBox: "0 0 20 20",
    body: "<path d=\"M10 2.5L2.5 6.25L10 10L17.5 6.25L10 2.5Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M2.5 13.75L10 17.5L17.5 13.75\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M2.5 10L10 13.75L17.5 10\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  },
  "pull-request": {
    viewBox: "0 0 20 20",
    body: "<circle cx=\"4.6875\" cy=\"4.0625\" r=\"1.875\" stroke=\"currentColor\" stroke-width=\"1.25\"/><circle cx=\"4.6875\" cy=\"15.9375\" r=\"1.875\" stroke=\"currentColor\" stroke-width=\"1.25\"/><circle cx=\"15.9375\" cy=\"15.9375\" r=\"1.875\" stroke=\"currentColor\" stroke-width=\"1.25\"/><path d=\"M4.6875 5.9375V14.0625M15.9375 14.0625V6.25A2.5 2.5 0 0 0 13.4375 3.75H9.6875M11.5625 1.875L9.6875 3.75L11.5625 5.625\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  },
  "history": {
    viewBox: "0 0 20 20",
    body: "<path d=\"M10 3.33301C6.31811 3.33301 3.33337 6.31775 3.33337 9.99967C3.33337 13.6816 6.31811 16.6663 10 16.6663C13.682 16.6663 16.6667 13.6816 16.6667 9.99967H15.4167C15.4167 12.9912 12.9915 15.4163 10 15.4163C7.00851 15.4163 4.58337 12.9912 4.58337 9.99967C4.58337 7.00818 7.00851 4.58301 10 4.58301C11.6454 4.58301 13.1219 5.29453 14.1525 6.42634L12.0834 6.42634V7.67634H16.0417V3.74967H14.7917V5.52741C13.5128 4.15283 11.8556 3.33301 10 3.33301ZM10.625 7.08301H9.37504V10.2588L11.8413 12.7251L12.7252 11.8412L10.625 9.74106V7.08301Z\" fill=\"currentColor\"/>",
  },
  "pin-filled": {
    viewBox: "0 0 24 24",
    body: "<path d=\"M9.5 14.5L3 21\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M5.00007 9.48528L14.1925 18.6777L15.8895 16.9806L15.4974 13.1944L21.0065 8.5211L15.1568 2.67141L10.4834 8.18034L6.69713 7.78823L5.00007 9.48528Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  },
  "local": {
    viewBox: "0 0 20 20",
    body: "<rect x=\"2.5\" y=\"3.5\" width=\"15\" height=\"10\" rx=\"1\" stroke=\"currentColor\"/><path d=\"M6 16.5H14\" stroke=\"currentColor\" stroke-linecap=\"square\"/><path d=\"M10 13.5V16.5\" stroke=\"currentColor\"/>",
  },
  "git-commit": {
    viewBox: "0 0 20 20",
    body: "<circle cx=\"10\" cy=\"10\" r=\"2.5\" stroke=\"currentColor\" stroke-width=\"1.25\"/><path d=\"M1.875 10H7.5M12.5 10H18.125\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"square\"/>",
  },
  "book-open-check": {
    viewBox: "0 0 24 24",
    body: "<path d=\"M12 21V7\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"m16 12 2 2 4-4\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M22 6V4a1 1 0 0 0-1-1h-5a4 4 0 0 0-4 4 4 4 0 0 0-4-4H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6a1 1 0 0 0 1-1v-1.3\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  },
  "wand-sparkles": {
    viewBox: "0 0 24 24",
    body: "<path d=\"m15 4 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3ZM19 13l.7 2.3L22 16l-2.3.7L19 19l-.7-2.3L16 16l2.3-.7L19 13ZM4 20 14 10\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  },
  "go-to-file": {
    viewBox: "0 0 20 20",
    body: "<path d=\"M12.5 2.917H7.5V17.083H16.667V7.083L12.5 2.917ZM12.5 2.917V7.083H16.667M5 14.167V7.917M2.917 10L5 7.917L7.083 10\" stroke=\"currentColor\" stroke-linecap=\"square\"/>",
  },
  "coffee": {
    viewBox: "0 0 24 24",
    body: "<path d=\"M17 8h1a4 4 0 1 1 0 8h-1\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 2v2M10 2v2M14 2v2\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"/>",
  },
  "circle-x-outline": {
    viewBox: "0 0 20 20",
    body: "<path d=\"M7.5 7.5L12.5 12.5M12.5 7.5L7.5 12.5M18.3333 10C18.3333 14.6024 14.6024 18.3333 10 18.3333C5.39763 18.3333 1.66667 14.6024 1.66667 10C1.66667 5.39763 5.39763 1.66667 10 1.66667C14.6024 1.66667 18.3333 5.39763 18.3333 10Z\" stroke=\"currentColor\" stroke-linecap=\"square\"/>",
  },
}

const documents = Object.fromEntries(
  Object.entries(ICONS).map(([name, icon]) => [
    `am:${name}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.viewBox}" fill="none">${icon.body}</svg>`,
  ]),
) as Record<`${string}:${string}`, string>

/** Registers the extra artwork. Call once when the agent manager mounts; the returned function withdraws it. */
export function registerAgentManagerIcons() {
  return registerIcons(documents)
}

/** Maps a plain icon name to the registered artwork name when the catalog lacks it. */
export function iconName(name: string): string {
  return name in ICONS ? `am:${name}` : name
}
