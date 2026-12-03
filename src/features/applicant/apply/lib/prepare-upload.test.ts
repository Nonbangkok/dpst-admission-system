import { describe, expect, it } from "vitest";
import { fitWithin, toJpegName } from "./prepare-upload";

describe("fitWithin", () => {
  it("shrinks a portrait phone photo to 2000px on its long side", () => {
    expect(fitWithin(3024, 4032)).toEqual({ width: 1500, height: 2000 });
  });

  it("shrinks a landscape photo", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 });
  });

  it("never enlarges a small image", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("toJpegName", () => {
  it("swaps the extension for .jpg", () => {
    expect(toJpegName("ปพ1-หน้า.PNG")).toBe("ปพ1-หน้า.jpg");
    expect(toJpegName("IMG_1234.jpeg")).toBe("IMG_1234.jpg");
  });

  it("adds .jpg when there is no extension", () => {
    expect(toJpegName("photo")).toBe("photo.jpg");
  });
});
