import { describe, expect, it } from "vitest";
import { clearPlainBackground, isDarkLogo } from "../client/src/lib/logoBackground";

const SIZE = 20;
type Color = [number, number, number, number];
const WHITE: Color = [255, 255, 255, 255];
const RED: Color = [200, 20, 30, 255];

function draw(paint: (x: number, y: number) => Color) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set(paint(x, y), (y * SIZE + x) * 4);
  return data;
}
const alphaAt = (data: Uint8ClampedArray, x: number, y: number) => data[(y * SIZE + x) * 4 + 3];
const inside = (x: number, y: number, from: number, to: number) => x >= from && x < to && y >= from && y < to;

describe("fundo da logo na animação de entrada", () => {
  it("clears the plain background and keeps the logo, including enclosed white details", () => {
    const data = draw((x, y) => (inside(x, y, 9, 11) ? WHITE : inside(x, y, 5, 15) ? RED : [250 + (x % 3), 252, 251, 255]));
    expect(clearPlainBackground(data, SIZE, SIZE)).toBe(true);
    expect(alphaAt(data, 0, 0)).toBe(0);
    expect(alphaAt(data, 4, 10)).toBe(0);
    expect(alphaAt(data, 5, 10)).toBe(255);
    expect(alphaAt(data, 10, 10)).toBe(255);
  });

  it("leaves logos that are already cut out, and pictures without a plain background", () => {
    const cutOut = draw((x, y) => (inside(x, y, 5, 15) ? RED : [0, 0, 0, 0]));
    const photo = draw((x, y) => [x * 12, y * 12, (x * y) % 255, 255]);
    for (const data of [cutOut, photo]) {
      const before = data.slice();
      expect(clearPlainBackground(data, SIZE, SIZE)).toBe(false);
      expect(data).toEqual(before);
    }
  });

  it("notices dark logos, which need the light opening screen", () => {
    expect(isDarkLogo(draw((x, y) => (inside(x, y, 5, 15) ? [10, 10, 20, 255] : [0, 0, 0, 0])))).toBe(true);
    expect(isDarkLogo(draw((x, y) => (inside(x, y, 5, 15) ? [80, 200, 240, 255] : [0, 0, 0, 0])))).toBe(false);
  });
});
