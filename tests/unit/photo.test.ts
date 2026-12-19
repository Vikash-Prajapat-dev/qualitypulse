import { describe, expect, it } from "vitest";

import { stripJpegMetadata } from "@/lib/photo";

const segment = (marker: number, body: string) => [
  0xff,
  marker,
  0,
  body.length + 2,
  ...Buffer.from(body),
];
const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
const table = segment(0xdb, "table");
// Entropy data with an escaped FF and a restart marker inside it.
const scan = [...segment(0xda, "scan"), 1, 0xff, 0x00, 2, 0xff, 0xd0, 3];
const jpeg = (...parts: number[][]) => new Uint8Array(parts.flat());

describe("photo metadata", () => {
  it("drops EXIF, XMP, comments and anything after the image", () => {
    const input = jpeg(
      SOI,
      segment(0xe0, "JFIF"),
      segment(0xe1, "Exif GPS 12.97,77.59"),
      segment(0xfe, "Taken by Asha"),
      table,
      scan,
      EOI,
      [...Buffer.from("trailing video with a location")],
    );
    expect(stripJpegMetadata(input)).toEqual(jpeg(SOI, table, scan, EOI));
  });

  it("keeps the later scans of a progressive image", () => {
    const input = jpeg(SOI, table, scan, segment(0xc4, "huffman"), scan, EOI);
    expect(stripJpegMetadata(input)).toEqual(input);
  });

  it.each([
    ["a PNG", jpeg([0x89, 0x50, 0x4e, 0x47])],
    ["text", new Uint8Array(Buffer.from("<script>alert(1)</script>"))],
    ["a header with no image", jpeg(SOI, EOI)],
    ["a cut-off file", jpeg(SOI, table, scan)],
    ["a segment longer than the file", jpeg(SOI, [0xff, 0xe1, 0xff, 0xff, 1])],
  ])("refuses %s", (_, input) => {
    expect(stripJpegMetadata(input)).toBeNull();
  });
});
