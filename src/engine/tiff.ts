import type { InspectionContext } from "./types";
import { decodeText } from "./utils";

const EXIF_TAGS: Record<number, string> = {
  270: "ImageDescription",
  271: "Make",
  272: "Model",
  274: "Orientation",
  282: "XResolution",
  283: "YResolution",
  296: "ResolutionUnit",
  305: "Software",
  306: "DateTime",
  315: "Artist",
  316: "HostComputer",
  33432: "Copyright",
  33434: "ExposureTime",
  33437: "FNumber",
  34855: "ISO",
  36864: "ExifVersion",
  36867: "DateTimeOriginal",
  36868: "DateTimeDigitized",
  36880: "OffsetTime",
  36881: "OffsetTimeOriginal",
  36882: "OffsetTimeDigitized",
  37377: "ShutterSpeedValue",
  37378: "ApertureValue",
  37380: "ExposureBiasValue",
  37383: "MeteringMode",
  37384: "LightSource",
  37385: "Flash",
  37386: "FocalLength",
  37500: "MakerNote",
  37510: "UserComment",
  40960: "FlashpixVersion",
  40961: "ColorSpace",
  40962: "PixelXDimension",
  40963: "PixelYDimension",
  41986: "ExposureMode",
  41987: "WhiteBalance",
  41989: "FocalLengthIn35mmFilm",
  42032: "CameraOwnerName",
  42033: "BodySerialNumber",
  42034: "LensSpecification",
  42035: "LensMake",
  42036: "LensModel",
  42037: "LensSerialNumber",
};

const GPS_TAGS: Record<number, string> = {
  0: "GPSVersionID",
  1: "GPSLatitudeRef",
  2: "GPSLatitude",
  3: "GPSLongitudeRef",
  4: "GPSLongitude",
  5: "GPSAltitudeRef",
  6: "GPSAltitude",
  7: "GPSTimeStamp",
  12: "GPSSpeedRef",
  13: "GPSSpeed",
  16: "GPSImgDirectionRef",
  17: "GPSImgDirection",
  18: "GPSMapDatum",
  29: "GPSDateStamp",
};

const TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  7: 1, // UNDEFINED
  9: 4, // SLONG
  10: 8, // SRATIONAL
};

const MAX_IFD_DEPTH = 6;
const MAX_IFD_ENTRIES = 512;
const MAX_VALUE_COUNT = 1_000_000;
const MAX_ARRAY_PREVIEW = 32;
const MAX_BINARY_PREVIEW = 32;

const utf16BeDecoder = new TextDecoder("utf-16be");
const utf16LeDecoder = new TextDecoder("utf-16le");

function decodeUtf16UserComment(
  payload: Uint8Array,
  tiffLittleEndian: boolean,
  maxChars: number,
): { text: string; truncated: boolean } {
  let offset = 0;
  let useLittleEndian = tiffLittleEndian;

  if (payload.length >= 2) {
    if (payload[0] === 0xfe && payload[1] === 0xff) {
      useLittleEndian = false;
      offset = 2;
    } else if (payload[0] === 0xff && payload[1] === 0xfe) {
      useLittleEndian = true;
      offset = 2;
    } else {
      // Heuristic for BOM-less UTF-16 EXIF UserComment (e.g., A1111/Forge writes UTF-16BE in II TIFFs)
      const sampleEnd = Math.min(payload.length - (payload.length % 2), 64);
      let evenZero = 0;
      let oddZero = 0;
      for (let i = 0; i < sampleEnd; i += 2) {
        if (payload[i] === 0 && payload[i + 1] !== 0) evenZero++;
        if (payload[i + 1] === 0 && payload[i] !== 0) oddZero++;
      }
      if (evenZero > oddZero) {
        useLittleEndian = false;
      } else if (oddZero > evenZero) {
        useLittleEndian = true;
      }
    }
  }

  const rawBody = payload.subarray(offset);
  const evenLength = rawBody.length - (rawBody.length % 2);
  const maxBytes = (maxChars + 1) * 2;
  const slice = rawBody.subarray(0, Math.min(evenLength, maxBytes));
  const decoder = useLittleEndian ? utf16LeDecoder : utf16BeDecoder;
  const text = decoder.decode(slice).replace(/\0+$/, "");
  const truncated = text.length > maxChars || evenLength > maxBytes;
  return { text, truncated };
}

/** Bounded TIFF/EXIF IFD parser with cyclic-offset, zero-denominator, and bounds protection. */
export function parseTiff(data: Uint8Array, ctx: InspectionContext): void {
  if (data.length < 8) {
    throw new Error("Truncated EXIF");
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const byteOrder = decodeText(data.subarray(0, 2));
  const little = byteOrder === "II";
  if (!little && byteOrder !== "MM") {
    throw new Error("Invalid EXIF byte order");
  }

  const bounds = (offset: number, size: number) => {
    if (
      !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(size) ||
      offset < 0 ||
      size < 0 ||
      offset + size > data.length
    ) {
      throw new Error("Truncated EXIF");
    }
  };

  const u16 = (offset: number) => {
    bounds(offset, 2);
    return view.getUint16(offset, little);
  };

  const u32 = (offset: number) => {
    bounds(offset, 4);
    return view.getUint32(offset, little);
  };

  if (u16(2) !== 42) {
    throw new Error("Invalid TIFF header");
  }

  const maxLen = ctx.options.maxValueLength;
  const seen = new Set<number>();

  const walk = (offset: number, group: string, depth: number) => {
    if (!offset) return;
    if (depth > MAX_IFD_DEPTH || seen.has(offset)) {
      throw new Error("Cyclic EXIF");
    }
    seen.add(offset);
    const count = u16(offset);
    if (count > MAX_IFD_ENTRIES) {
      throw new Error("EXIF field limit");
    }
    bounds(offset + 2, count * 12 + 4);

    for (let i = 0; i < count; i++) {
      const entryOffset = offset + 2 + i * 12;
      const tag = u16(entryOffset);
      const type = u16(entryOffset + 2);
      const numComponents = u32(entryOffset + 4);

      if (tag === 34665 || tag === 34853) {
        walk(
          u32(entryOffset + 8),
          tag === 34853 ? "GPS" : "EXIF",
          depth + 1,
        );
        continue;
      }

      const typeSize = TYPE_SIZES[type];
      if (!typeSize) {
        ctx.markPartial();
        continue;
      }
      if (numComponents > MAX_VALUE_COUNT) {
        throw new Error("EXIF value limit");
      }

      const byteLength = numComponents * typeSize;
      const start = byteLength <= 4 ? entryOffset + 8 : u32(entryOffset + 8);
      bounds(start, byteLength);

      let value = "";

      if (type === 2) {
        value = decodeText(
          data.subarray(start, start + Math.min(byteLength, maxLen + 1)),
        ).replace(/\0+$/, "");
        if (
          value.length > maxLen ||
          byteLength > maxLen + 1 ||
          (byteLength === maxLen + 1 && data[start + maxLen] !== 0)
        ) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (
        type === 1 ||
        type === 3 ||
        type === 4 ||
        type === 5 ||
        type === 9 ||
        type === 10
      ) {
        const values: string[] = [];
        const decimals: (number | null)[] = [];
        const previewCount = Math.min(numComponents, MAX_ARRAY_PREVIEW);
        for (let j = 0; j < previewCount; j++) {
          const itemOffset = start + j * typeSize;
          if (type === 5 || type === 10) {
            const num =
              type === 10
                ? view.getInt32(itemOffset, little)
                : u32(itemOffset);
            const den =
              type === 10
                ? view.getInt32(itemOffset + 4, little)
                : u32(itemOffset + 4);
            if (den === 0) {
              values.push(`${num}/0 (unknown)`);
              decimals.push(null);
              ctx.markPartial(
                "An EXIF rational has a zero denominator; its value is unknown.",
              );
            } else {
              values.push(`${num}/${den}`);
              decimals.push(num / den);
            }
          } else {
            const numeric =
              type === 1
                ? data[itemOffset]
                : type === 3
                  ? u16(itemOffset)
                  : type === 9
                    ? view.getInt32(itemOffset, little)
                    : u32(itemOffset);
            values.push(String(numeric));
            decimals.push(numeric);
          }
        }
        value = values.join(", ");
        if (
          group === "GPS" &&
          (tag === 2 || tag === 4) &&
          numComponents === 3 &&
          decimals.every((entry): entry is number => entry !== null)
        ) {
          value += ` (${decimals[0]}° ${decimals[1]}′ ${decimals[2]}″)`;
        }
        if (numComponents > MAX_ARRAY_PREVIEW) {
          value += " …";
          ctx.markPartial(
            "Some EXIF arrays are limited to their first 32 elements.",
          );
        }
      } else if (
        type === 7 &&
        tag === 37510 &&
        byteLength >= 8 &&
        decodeText(data.subarray(start, start + 8)) === "ASCII\0\0\0"
      ) {
        value = decodeText(
          data.subarray(start + 8, start + Math.min(byteLength, maxLen + 9)),
        ).replace(/\0+$/, "");
        if (value.length > maxLen || byteLength > maxLen + 9) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (
        type === 7 &&
        tag === 37510 &&
        byteLength >= 8 &&
        decodeText(data.subarray(start, start + 8)) === "UNICODE\0"
      ) {
        const decoded = decodeUtf16UserComment(
          data.subarray(start + 8, start + byteLength),
          little,
          maxLen,
        );
        value = decoded.text;
        if (decoded.truncated) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (type === 7 && (tag === 36864 || tag === 40960)) {
        value = decodeText(
          data.subarray(start, start + Math.min(byteLength, maxLen + 1)),
        );
      } else {
        const preview = Array.from(
          data.subarray(start, start + Math.min(byteLength, MAX_BINARY_PREVIEW)),
        )
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join(" ");
        value = `${byteLength} bytes: ${preview}`;
        if (byteLength > MAX_BINARY_PREVIEW) {
          ctx.markPartial(
            "Some binary EXIF values show only the first 32 bytes.",
          );
        }
      }

      const tagName =
        (group === "GPS" ? GPS_TAGS : EXIF_TAGS)[tag] ||
        `0x${tag.toString(16)}`;
      ctx.addField(group, tagName, value);
    }

    const nextIfd = u32(offset + 2 + count * 12);
    if (nextIfd) {
      walk(nextIfd, "EXIF thumbnail", depth + 1);
    }
  };

  walk(u32(4), "EXIF", 0);
}
