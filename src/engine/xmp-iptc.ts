import type { InspectionContext } from "./types";
import { decodeText } from "./utils";

/** 262,144 UTF-16 code units scanned for high-signal structured XMP properties before 4,096-char UI display truncation. */
const MAX_XMP_SCAN_CHARS = 256 * 1024;
const MAX_BIM_RESOURCES = 128;
const MAX_IPTC_DATASETS = 256;

const IPTC_APP_DATASETS: Record<number, string> = {
  5: "ObjectName",
  25: "Keywords",
  55: "DateCreated",
  60: "TimeCreated",
  80: "By-line",
  85: "By-lineTitle",
  90: "City",
  95: "Province-State",
  100: "Country-PrimaryLocationCode",
  101: "Country-PrimaryLocationName",
  105: "Headline",
  110: "Credit",
  115: "Source",
  116: "CopyrightNotice",
  120: "Caption-Abstract",
  122: "Writer-Editor",
};

function matchXmpProperty(xml: string, localName: string): string | null {
  const attrPattern = new RegExp(
    `\\b(?:[A-Za-z0-9_-]+:)?${localName}\\s*=\\s*["']([^"'<>]{1,512})["']`,
  );
  const attrMatch = attrPattern.exec(xml);
  if (attrMatch?.[1]) {
    return attrMatch[1].trim();
  }

  const resourcePattern = new RegExp(
    `<(?:[A-Za-z0-9_-]+:)?${localName}\\b[^>]{0,256}\\brdf:resource\\s*=\\s*["']([^"'<>]{1,512})["']`,
    "i",
  );
  const resourceMatch = resourcePattern.exec(xml);
  if (resourceMatch?.[1]) {
    return resourceMatch[1].trim();
  }

  const elementPattern = new RegExp(
    `<(?:[A-Za-z0-9_-]+:)?${localName}\\b[^>]{0,128}>([^<>]{1,512})<\\/(?:[A-Za-z0-9_-]+:)?${localName}>`,
    "i",
  );
  const elementMatch = elementPattern.exec(xml);
  if (elementMatch?.[1]) {
    return elementMatch[1].trim();
  }

  return null;
}

/**
 * Record an XMP packet and extract high-signal structured fields (such as IPTC DigitalSourceType
 * and xmp:CreatorTool) from a bounded 262,144 UTF-16 code-unit prefix before display truncation occurs.
 */
export function recordXmpPacket(
  rawPacket: string,
  ctx: InspectionContext,
  tag = "Packet",
): void {
  const cleanPacket = rawPacket.replace(/\0+$/, "");
  ctx.addField("XMP", tag, cleanPacket);

  const scanSlice = cleanPacket.slice(0, MAX_XMP_SCAN_CHARS);
  if (cleanPacket.length > MAX_XMP_SCAN_CHARS) {
    ctx.markPartial(
      "Large XMP packet exceeded the 262,144-character (UTF-16 code units) structured-field scan window.",
    );
  }

  const digitalSourceType = matchXmpProperty(scanSlice, "DigitalSourceType");
  if (digitalSourceType) {
    ctx.addField("IPTC", "DigitalSourceType", digitalSourceType);
  }

  const creatorTool = matchXmpProperty(scanSlice, "CreatorTool");
  if (creatorTool) {
    ctx.addField("XMP", "CreatorTool", creatorTool);
  }

  const credit = matchXmpProperty(scanSlice, "Credit");
  if (credit) {
    ctx.addField("XMP", "Credit", credit);
  }

  if (
    (/\bc2pa:/i.test(scanSlice) || /c2pa\.org/i.test(scanSlice)) &&
    !ctx.fields.some((f) => f.group === "XMP" && f.tag === "C2PAReference")
  ) {
    ctx.addField(
      "XMP",
      "C2PAReference",
      "XMP text references C2PA metadata (not an embedded JUMBF container box; cryptographic signature not validated)",
    );
  }
}

/**
 * Inspect a JPEG APP13 Photoshop / IPTC segment.
 * Parses standard 8BIM resource 0x0404 (IPTC-NAA IIM Application Record 2) datasets with strict bounds,
 * falling back to an APP13 byte-count row when no Record 2 datasets are extracted.
 */
export function parsePhotoshopApp13(
  data: Uint8Array,
  ctx: InspectionContext,
): void {
  const header = "Photoshop 3.0\0";
  if (
    data.length <= header.length ||
    decodeText(data.subarray(0, header.length)) !== header
  ) {
    ctx.addField("IPTC/Photoshop", "APP13", `${data.length} bytes`);
    return;
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let cursor = header.length;
  let resourceCount = 0;
  let extractedIptc = 0;

  while (cursor + 12 <= data.length && resourceCount < MAX_BIM_RESOURCES) {
    resourceCount++;
    const signature = decodeText(data.subarray(cursor, cursor + 4));
    if (signature !== "8BIM") {
      ctx.markPartial("Non-8BIM block encountered in JPEG APP13 segment.");
      break;
    }
    const resourceId = view.getUint16(cursor + 4);
    const nameLength = data[cursor + 6];
    // Pascal string length byte + name bytes padded to even total length
    const paddedNameSize = nameLength + 1 + ((nameLength + 1) % 2);
    const sizeOffset = cursor + 6 + paddedNameSize;
    if (sizeOffset + 4 > data.length) {
      ctx.markPartial("Truncated 8BIM resource header in JPEG APP13.");
      break;
    }
    const resourceSize = view.getUint32(sizeOffset);
    const dataStart = sizeOffset + 4;
    if (dataStart + resourceSize > data.length) {
      ctx.markPartial("Truncated 8BIM resource payload in JPEG APP13.");
      break;
    }

    if (resourceId === 0x0404) {
      extractedIptc += parseIptcIimBlock(
        data.subarray(dataStart, dataStart + resourceSize),
        ctx,
      );
    }

    cursor = dataStart + resourceSize + (resourceSize % 2);
  }

  if (extractedIptc === 0) {
    ctx.addField("IPTC/Photoshop", "APP13", `${data.length} bytes`);
  }
}

function parseIptcIimBlock(
  block: Uint8Array,
  ctx: InspectionContext,
): number {
  const view = new DataView(block.buffer, block.byteOffset, block.byteLength);
  let cursor = 0;
  let datasets = 0;
  let added = 0;

  while (cursor + 5 <= block.length && datasets < MAX_IPTC_DATASETS) {
    if (block[cursor] !== 0x1c) {
      break;
    }
    datasets++;
    const record = block[cursor + 1];
    const dataset = block[cursor + 2];
    const rawSize = view.getUint16(cursor + 3);
    cursor += 5;

    let length = rawSize;
    if ((rawSize & 0x8000) !== 0) {
      // Extended dataset length
      const lenByteCount = rawSize & 0x7fff;
      if (lenByteCount > 4 || cursor + lenByteCount > block.length) {
        ctx.markPartial("Unsupported extended IPTC-IIM dataset length.");
        break;
      }
      length = 0;
      for (let i = 0; i < lenByteCount; i++) {
        length = length * 256 + block[cursor + i];
      }
      cursor += lenByteCount;
    }

    if (cursor + length > block.length) {
      ctx.markPartial("Truncated IPTC-IIM dataset payload.");
      break;
    }

    if (record === 2) {
      const tagName = IPTC_APP_DATASETS[dataset] ?? `2:${dataset}`;
      const value = decodeText(
        block.subarray(cursor, cursor + Math.min(length, ctx.options.maxValueLength + 1)),
      ).replace(/\0+$/, "");
      ctx.addField("IPTC", tagName, value);
      added++;
    }

    cursor += length;
  }

  return added;
}
