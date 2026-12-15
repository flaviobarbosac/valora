// Takes the plain background off a company logo (usually a JPG, or a PNG on a white box),
// so the opening animation shows only the logo.

/** Largest colour distance still counted as background (covers JPG noise). */
const TOLERANCE = 42;
/** Colour distance from which a pixel on the outline is fully part of the logo. */
const SOLID = 130;
const MAX_SIDE = 512;

/**
 * Clears, in place, the plain colour connected to the edges of an RGBA image. Areas of the
 * same colour enclosed by the logo stay, since they can be part of it (white letters in a badge).
 * Returns false, leaving the image alone, when it is already cut out or has no plain background.
 */
export function clearPlainBackground(data: Uint8ClampedArray, width: number, height: number): boolean {
  const total = width * height;
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);

  const distance = (pixel: number, [r, g, b]: number[]) => Math.hypot(data[pixel * 4] - r, data[pixel * 4 + 1] - g, data[pixel * 4 + 2] - b);
  if (border.filter((pixel) => data[pixel * 4 + 3] < 250).length > border.length * 0.1) return false;

  const corners = [0, width - 1, total - width, total - 1].map((pixel) => [data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]]);
  const matches = corners.map((color) => border.filter((pixel) => distance(pixel, color) <= TOLERANCE).length);
  const best = Math.max(...matches);
  if (best < border.length * 0.7) return false;
  const background = corners[matches.indexOf(best)];

  const cleared = new Uint8Array(total);
  const queue: number[] = [];
  const visit = (pixel: number) => {
    if (cleared[pixel] || distance(pixel, background) > TOLERANCE) return;
    cleared[pixel] = 1;
    queue.push(pixel);
  };
  border.forEach(visit);
  for (let head = 0; head < queue.length; head++) {
    const pixel = queue[head];
    const x = pixel % width;
    if (x > 0) visit(pixel - 1);
    if (x < width - 1) visit(pixel + 1);
    if (pixel >= width) visit(pixel - width);
    if (pixel < total - width) visit(pixel + width);
  }
  // Nothing recognizable would be left.
  if (queue.length > total * 0.995) return false;

  // The outline blends logo and background: make it see-through and take the background colour out.
  for (let pixel = 0; pixel < total; pixel++) {
    if (cleared[pixel]) continue;
    const x = pixel % width;
    const onOutline = (x > 0 && cleared[pixel - 1]) || (x < width - 1 && cleared[pixel + 1]) || cleared[pixel - width] || cleared[pixel + width];
    if (!onOutline) continue;
    const alpha = Math.min(1, distance(pixel, background) / SOLID);
    for (let channel = 0; channel < 3; channel++) {
      data[pixel * 4 + channel] = (data[pixel * 4 + channel] - (1 - alpha) * background[channel]) / alpha;
    }
    data[pixel * 4 + 3] *= alpha;
  }
  for (const pixel of queue) data[pixel * 4 + 3] = 0;
  return true;
}

/** True when a good part of the visible logo is too dark to read over the dark opening screen. */
export function isDarkLogo(data: Uint8ClampedArray): boolean {
  let visible = 0;
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    visible++;
    if (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] < 70) dark++;
  }
  return visible > 0 && dark / visible > 0.3;
}

/** The logo without its background. Falls back to the original image if it cannot be read. */
export async function cutOutLogo(source: string): Promise<{ src: string; dark: boolean }> {
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return { src: source, dark: false };
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const changed = clearPlainBackground(pixels.data, canvas.width, canvas.height);
    const dark = isDarkLogo(pixels.data);
    if (!changed) return { src: source, dark };
    context.putImageData(pixels, 0, 0);
    return { src: canvas.toDataURL("image/png"), dark };
  } catch {
    return { src: source, dark: false };
  }
}
