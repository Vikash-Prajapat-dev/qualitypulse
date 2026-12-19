// Phone photos carry location, device and time data that could identify a reporter.
// The server keeps only the picture: every APPn and comment segment is dropped,
// as is anything after the end of the image. Returns null if this is not a JPEG.
export const MAX_PHOTO_BYTES = 1_000_000;

export function stripJpegMetadata(input: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (input[0] !== 0xff || input[1] !== 0xd8) return null;

  const kept: Uint8Array[] = [input.subarray(0, 2)];
  let i = 2;
  let hasScan = false;

  while (i + 1 < input.length) {
    if (input[i] !== 0xff) return null;
    const marker = input[i + 1]!;

    if (marker === 0xff) {
      i += 1; // padding
      continue;
    }
    if (marker === 0xd9) {
      if (!hasScan) return null;
      kept.push(input.subarray(i, i + 2));
      return new Uint8Array(Buffer.concat(kept));
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) return null;

    const length = (input[i + 2]! << 8) | input[i + 3]!;
    let end = i + 2 + length;
    if (length < 2 || !(end <= input.length)) return null;

    if (marker === 0xda) {
      hasScan = true;
      // Picture data runs to the next marker; FF00 and restart markers belong to it.
      while (end + 1 < input.length) {
        const next = input[end + 1]!;
        if (input[end] === 0xff && next !== 0x00 && !(next >= 0xd0 && next <= 0xd7)) break;
        end += 1;
      }
    }

    const metadata = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!metadata) kept.push(input.subarray(i, end));
    i = end;
  }
  return null;
}
