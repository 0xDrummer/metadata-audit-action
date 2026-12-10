import { parseJumbfDescription, type JumbfDescriptionResult } from "./jumbf";
import { parseTiff } from "./tiff";
import type { ImageFormat, InspectionContext } from "./types";
import { checkBounds, decodeText, toHex } from "./utils";
import { recordXmpPacket } from "./xmp-iptc";

const AVIF_BRANDS = new Set(["avif", "avis", "MA1B", "MA1A"]);
const HEIC_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

const XMP_UUID = "be7acfcb97a942e89c71999491e3afac";
const C2PA_JUMBF_UUID = "d8fec3d61b0e483c92975828877ec481";

const MAX_BOXES = 256;
const MAX_ITEMS = 512;
const MAX_EXTENTS = 64;
const MAX_ITEM_BYTES = 4 * 1024 * 1024;

interface Box {
  type: string;
  start: number;
  headerSize: number;
  end: number;
}

interface ItemInfo {
  itemId: number;
  itemType: string;
  itemName: string;
  contentType: string;
  itemUriType: string;
}

interface ItemExtent {
  offset: number;
  length: number;
}

interface ItemLocation {
  itemId: number;
  constructionMethod: number;
  dataReferenceIndex: number;
  baseOffset: number;
  extents: ItemExtent[];
}

function readBox(
  bytes: Uint8Array,
  view: DataView,
  offset: number,
  limit: number,
): Box {
  if (offset + 8 > limit) {
    throw new Error("Truncated ISOBMFF box header");
  }
  const size32 = view.getUint32(offset);
  const type = decodeText(bytes.subarray(offset + 4, offset + 8));

  let headerSize = 8;
  let boxSize: number;

  if (size32 === 0) {
    boxSize = limit - offset;
  } else if (size32 === 1) {
    if (offset + 16 > limit) {
      throw new Error("Truncated ISOBMFF extended box size");
    }
    const bigSize = view.getBigUint64(offset + 8);
    if (bigSize > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("ISOBMFF box size exceeds safe integer bounds");
    }
    boxSize = Number(bigSize);
    headerSize = 16;
  } else {
    boxSize = size32;
  }

  if (boxSize < headerSize || offset + boxSize > limit) {
    throw new Error(`Invalid ISOBMFF box bounds for "${type}"`);
  }

  return {
    type,
    start: offset,
    headerSize,
    end: offset + boxSize,
  };
}

function readUintVariable(
  view: DataView,
  offset: number,
  size: number,
  limit: number,
): number {
  if (size === 0) return 0;
  if (offset + size > limit) {
    throw new Error("Truncated ISOBMFF integer field");
  }
  if (size === 4) return view.getUint32(offset);
  if (size === 8) {
    const val = view.getBigUint64(offset);
    if (val > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("ISOBMFF 64-bit integer exceeds safe bounds");
    }
    return Number(val);
  }
  throw new Error(`Unsupported ISOBMFF field size: ${size}`);
}

function readCString(
  bytes: Uint8Array,
  offset: number,
  limit: number,
): { value: string; nextOffset: number } {
  let end = offset;
  while (end < limit && bytes[end] !== 0) {
    end++;
  }
  const value = decodeText(bytes.subarray(offset, end));
  return { value, nextOffset: end < limit ? end + 1 : end };
}

/** Detect AVIF or HEIC/HEIF ISOBMFF files from their leading `ftyp` box. */
export function detectIsoBmffFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length < 16) return null;
  if (decodeText(bytes.subarray(4, 8)) !== "ftyp") return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ftyp: Box;
  try {
    ftyp = readBox(bytes, view, 0, bytes.length);
  } catch {
    return null;
  }

  const payloadStart = ftyp.start + ftyp.headerSize;
  if (payloadStart + 8 > ftyp.end) return null;

  const brands: string[] = [];
  brands.push(decodeText(bytes.subarray(payloadStart, payloadStart + 4)));
  for (let p = payloadStart + 8; p + 4 <= ftyp.end; p += 4) {
    brands.push(decodeText(bytes.subarray(p, p + 4)));
  }

  // Prefer AVIF detection first because AVIF files often list `mif1` as a compatible brand.
  if (brands.some((brand) => AVIF_BRANDS.has(brand))) {
    return "avif";
  }
  if (brands.some((brand) => HEIC_BRANDS.has(brand))) {
    return "heic";
  }
  return null;
}

function parseIinf(
  bytes: Uint8Array,
  view: DataView,
  box: Box,
): Map<number, ItemInfo> {
  const items = new Map<number, ItemInfo>();
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 6 > box.end) {
    throw new Error("Truncated ISOBMFF iinf box");
  }

  const version = bytes[bodyStart];
  const countSize = version === 0 ? 2 : 4;
  if (bodyStart + 4 + countSize > box.end) {
    throw new Error("Truncated ISOBMFF iinf entry count");
  }
  const entryCount =
    version === 0
      ? view.getUint16(bodyStart + 4)
      : view.getUint32(bodyStart + 4);

  if (entryCount > MAX_ITEMS) {
    throw new Error("ISOBMFF item count limit exceeded");
  }

  let cursor = bodyStart + 4 + countSize;
  let parsed = 0;

  while (cursor < box.end && parsed < entryCount) {
    const child = readBox(bytes, view, cursor, box.end);
    cursor = child.end;
    if (child.type !== "infe") continue;
    parsed++;

    const infeBody = child.start + child.headerSize;
    if (infeBody + 4 > child.end) continue;
    const infeVersion = bytes[infeBody];
    if (infeVersion !== 2 && infeVersion !== 3) {
      continue;
    }

    let p = infeBody + 4;
    const idSize = infeVersion === 2 ? 2 : 4;
    if (p + idSize + 2 + 4 > child.end) {
      throw new Error("Truncated ISOBMFF infe box");
    }

    const itemId =
      infeVersion === 2 ? view.getUint16(p) : view.getUint32(p);
    p += idSize;
    // Skip item_protection_index (2 bytes)
    p += 2;
    const itemType = decodeText(bytes.subarray(p, p + 4));
    p += 4;

    const nameRes = readCString(bytes, p, child.end);
    p = nameRes.nextOffset;

    let contentType = "";
    let itemUriType = "";

    if (itemType === "mime" && p < child.end) {
      const contentRes = readCString(bytes, p, child.end);
      contentType = contentRes.value;
    } else if (itemType === "uri " && p < child.end) {
      const uriRes = readCString(bytes, p, child.end);
      itemUriType = uriRes.value;
    }

    items.set(itemId, {
      itemId,
      itemType,
      itemName: nameRes.value,
      contentType,
      itemUriType,
    });
  }

  return items;
}

function parseIloc(
  bytes: Uint8Array,
  view: DataView,
  box: Box,
): Map<number, ItemLocation> {
  const locations = new Map<number, ItemLocation>();
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 8 > box.end) {
    throw new Error("Truncated ISOBMFF iloc box");
  }

  const version = bytes[bodyStart];
  if (version > 2) {
    throw new Error(`Unsupported ISOBMFF iloc version: ${version}`);
  }

  const sizes1 = bytes[bodyStart + 4];
  const sizes2 = bytes[bodyStart + 5];
  const offsetSize = (sizes1 >>> 4) & 0x0f;
  const lengthSize = sizes1 & 0x0f;
  const baseOffsetSize = (sizes2 >>> 4) & 0x0f;
  const indexSize = version === 1 || version === 2 ? sizes2 & 0x0f : 0;

  for (const s of [offsetSize, lengthSize, baseOffsetSize, indexSize]) {
    if (s !== 0 && s !== 4 && s !== 8) {
      throw new Error(`Invalid ISOBMFF iloc field size: ${s}`);
    }
  }

  let cursor = bodyStart + 6;
  const itemCount =
    version < 2
      ? (() => {
          if (cursor + 2 > box.end) throw new Error("Truncated iloc item count");
          const c = view.getUint16(cursor);
          cursor += 2;
          return c;
        })()
      : (() => {
          if (cursor + 4 > box.end) throw new Error("Truncated iloc item count");
          const c = view.getUint32(cursor);
          cursor += 4;
          return c;
        })();

  if (itemCount > MAX_ITEMS) {
    throw new Error("ISOBMFF iloc item count limit exceeded");
  }

  for (let i = 0; i < itemCount; i++) {
    const idSize = version < 2 ? 2 : 4;
    if (cursor + idSize > box.end) throw new Error("Truncated iloc item_ID");
    const itemId =
      version < 2 ? view.getUint16(cursor) : view.getUint32(cursor);
    cursor += idSize;

    let constructionMethod = 0;
    if (version === 1 || version === 2) {
      if (cursor + 2 > box.end) {
        throw new Error("Truncated iloc construction_method");
      }
      constructionMethod = view.getUint16(cursor) & 0x000f;
      cursor += 2;
    }

    if (cursor + 2 > box.end) {
      throw new Error("Truncated iloc data_reference_index");
    }
    const dataReferenceIndex = view.getUint16(cursor);
    cursor += 2;

    const baseOffset = readUintVariable(view, cursor, baseOffsetSize, box.end);
    cursor += baseOffsetSize;

    if (cursor + 2 > box.end) {
      throw new Error("Truncated iloc extent_count");
    }
    const extentCount = view.getUint16(cursor);
    cursor += 2;
    if (extentCount > MAX_EXTENTS) {
      throw new Error("ISOBMFF iloc extent limit exceeded");
    }

    const extents: ItemExtent[] = [];
    for (let e = 0; e < extentCount; e++) {
      if ((version === 1 || version === 2) && indexSize > 0) {
        if (cursor + indexSize > box.end) {
          throw new Error("Truncated iloc extent_index");
        }
        cursor += indexSize;
      }
      const extentOffset = readUintVariable(view, cursor, offsetSize, box.end);
      cursor += offsetSize;
      const extentLength = readUintVariable(view, cursor, lengthSize, box.end);
      cursor += lengthSize;
      extents.push({ offset: extentOffset, length: extentLength });
    }

    locations.set(itemId, {
      itemId,
      constructionMethod,
      dataReferenceIndex,
      baseOffset,
      extents,
    });
  }

  return locations;
}

function readItemPayload(
  bytes: Uint8Array,
  location: ItemLocation,
  idatPayload: Uint8Array | null,
  ctx: InspectionContext,
): Uint8Array | null {
  if (location.dataReferenceIndex !== 0) {
    ctx.markPartial(
      "External ISOBMFF data references are not followed locally.",
    );
    return null;
  }

  if (location.constructionMethod !== 0 && location.constructionMethod !== 1) {
    ctx.markPartial(
      "Unsupported ISOBMFF item construction method encountered.",
    );
    return null;
  }

  const source =
    location.constructionMethod === 1 ? idatPayload : bytes;
  if (!source) {
    throw new Error("ISOBMFF iloc references missing idat box");
  }

  let totalLength = 0;
  for (const ext of location.extents) {
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    checkBounds(source.length, start, len, "ISOBMFF item extent out of bounds");
    totalLength += len;
    if (totalLength > MAX_ITEM_BYTES) {
      ctx.markPartial(
        "An ISOBMFF metadata item exceeded the 4 MiB local inspection limit.",
      );
      return null;
    }
  }

  if (location.extents.length === 1) {
    const ext = location.extents[0];
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    return source.subarray(start, start + len);
  }

  const assembled = new Uint8Array(totalLength);
  let cursor = 0;
  for (const ext of location.extents) {
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    assembled.set(source.subarray(start, start + len), cursor);
    cursor += len;
  }
  return assembled;
}

function inspectUuidBox(
  bytes: Uint8Array,
  box: Box,
  ctx: InspectionContext,
): void {
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 16 > box.end) {
    throw new Error("Truncated ISOBMFF uuid box");
  }
  const uuid = toHex(bytes.subarray(bodyStart, bodyStart + 16));
  const payload = bytes.subarray(bodyStart + 16, box.end);

  if (uuid === XMP_UUID) {
    recordXmpPacket(decodeText(payload), ctx);
  } else if (uuid === C2PA_JUMBF_UUID) {
    ctx.addField(
      "C2PA candidate",
      "uuid",
      "ISOBMFF C2PA JUMBF box present; cryptographic signature not validated",
    );
  } else {
    ctx.markPartial();
    ctx.addField("Unparsed ISOBMFF", `uuid:${uuid}`, `${payload.length} bytes`);
  }
}

function recordIsoBmffJumb(
  res: JumbfDescriptionResult | null,
  tag: string,
  kindLabel: "box" | "item",
  ctx: InspectionContext,
): void {
  if (!res || res.status === "missing") {
    ctx.markPartial(
      `ISOBMFF JUMBF ${kindLabel} missing a leading jumd description box.`,
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (missing jumd description box)`,
    );
    return;
  }
  if (res.status === "incomplete") {
    ctx.markPartial(
      `ISOBMFF JUMBF ${kindLabel} has an incomplete or truncated jumd description box.`,
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (incomplete jumd description box)`,
    );
    return;
  }

  const desc = res.description;
  if (desc.c2paKind === "manifest-store") {
    ctx.addField(
      "C2PA candidate",
      tag,
      `ISOBMFF C2PA JUMBF manifest store ${kindLabel} present; cryptographic signature not validated`,
    );
  } else if (desc.c2paKind === "manifest-store-unlabeled") {
    ctx.markPartial(
      `ISOBMFF C2PA manifest-store UUID found without standard "c2pa" JUMBF label.`,
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `C2PA manifest-store UUID present without standard "c2pa" label (ISOBMFF ${kindLabel}; cryptographic signature not validated)`,
    );
  } else if (desc.c2paKind === "standalone-manifest") {
    ctx.markPartial(
      `Standalone C2PA JUMBF manifest (c2ma) found in ISOBMFF ${kindLabel} without a manifest store wrapper.`,
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `Standalone C2PA JUMBF manifest marker present without manifest store wrapper (ISOBMFF ${kindLabel}; cryptographic signature not validated)`,
    );
  } else if (desc.c2paKind === "standalone-update-manifest") {
    ctx.markPartial(
      `Standalone C2PA JUMBF update manifest (c2um) found in ISOBMFF ${kindLabel} without a manifest store wrapper.`,
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `Standalone C2PA JUMBF update manifest marker present without manifest store wrapper (ISOBMFF ${kindLabel}; cryptographic signature not validated)`,
    );
  } else {
    ctx.markPartial(
      `Non-C2PA ISOBMFF JUMBF ${kindLabel} payload was not interpreted.`,
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (non-C2PA, type ${desc.typeUuid}${desc.label ? `, label "${desc.label}"` : ""})`,
    );
  }
}

function inspectMetaBox(
  bytes: Uint8Array,
  view: DataView,
  metaBox: Box,
  ctx: InspectionContext,
): void {
  const bodyStart = metaBox.start + metaBox.headerSize;
  if (bodyStart + 4 > metaBox.end) {
    throw new Error("Truncated ISOBMFF meta box");
  }

  // Standard ISO 14496-12 meta box is a FullBox (4 bytes version+flags).
  let cursor = bodyStart + 4;
  let childCount = 0;
  let itemInfos: Map<number, ItemInfo> | null = null;
  let itemLocations: Map<number, ItemLocation> | null = null;
  let idatPayload: Uint8Array | null = null;

  while (cursor < metaBox.end) {
    if (++childCount > MAX_BOXES) {
      throw new Error("ISOBMFF meta child box limit exceeded");
    }
    const child = readBox(bytes, view, cursor, metaBox.end);
    cursor = child.end;

    if (child.type === "iinf") {
      itemInfos = parseIinf(bytes, view, child);
    } else if (child.type === "iloc") {
      itemLocations = parseIloc(bytes, view, child);
    } else if (child.type === "idat") {
      idatPayload = bytes.subarray(child.start + child.headerSize, child.end);
    } else if (child.type === "uuid") {
      inspectUuidBox(bytes, child, ctx);
    } else if (child.type === "c2pa") {
      ctx.addField(
        "C2PA candidate",
        child.type,
        "ISOBMFF C2PA box present; cryptographic signature not validated",
      );
    } else if (child.type === "jumb") {
      recordIsoBmffJumb(
        parseJumbfDescription(
          bytes.subarray(child.start + child.headerSize, child.end),
        ),
        "jumb",
        "box",
        ctx,
      );
    }
  }

  if (!itemInfos) return;

  for (const info of itemInfos.values()) {
    const isExif = info.itemType === "Exif";
    const isXmpMime =
      info.itemType === "mime" &&
      /rdf\+xml|xmp/i.test(info.contentType);
    const isC2paItem =
      info.itemType === "c2pa" ||
      (info.itemType === "mime" && /c2pa/i.test(info.contentType)) ||
      (info.itemType === "uri " && /c2pa/i.test(info.itemUriType));
    const isGenericJumbItem =
      !isC2paItem &&
      (info.itemType === "jumb" ||
        (info.itemType === "mime" && /jumb/i.test(info.contentType)) ||
        (info.itemType === "uri " && /jumb/i.test(info.itemUriType)));

    if (!isExif && !isXmpMime && !isC2paItem && !isGenericJumbItem) {
      continue;
    }

    if (isC2paItem) {
      ctx.addField(
        "C2PA candidate",
        info.itemType.trim(),
        "ISOBMFF C2PA item present; cryptographic signature not validated",
      );
      continue;
    }

    if (isGenericJumbItem) {
      const location = itemLocations?.get(info.itemId);
      const payload = location
        ? readItemPayload(bytes, location, idatPayload, ctx)
        : null;
      recordIsoBmffJumb(
        payload ? parseJumbfDescription(payload) : null,
        info.itemType.trim(),
        "item",
        ctx,
      );
      continue;
    }

    const location = itemLocations?.get(info.itemId);
    if (!location) {
      ctx.markPartial(
        `ISOBMFF metadata item ${info.itemId} (${info.itemType}) has no iloc entry.`,
      );
      continue;
    }

    const payload = readItemPayload(bytes, location, idatPayload, ctx);
    if (!payload) continue;

    if (isExif) {
      if (payload.length < 4) {
        throw new Error("Truncated ISOBMFF Exif item header");
      }
      const exifView = new DataView(
        payload.buffer,
        payload.byteOffset,
        payload.byteLength,
      );
      const tiffOffset = exifView.getUint32(0);
      const tiffStart = 4 + tiffOffset;
      if (tiffStart >= payload.length) {
        throw new Error("ISOBMFF Exif TIFF header offset out of bounds");
      }
      parseTiff(payload.subarray(tiffStart), ctx);
    } else if (isXmpMime) {
      recordXmpPacket(decodeText(payload), ctx);
    }
  }
}

/** Bounded AVIF / HEIC ISOBMFF metadata container inspector. */
export function inspectIsoBmff(
  bytes: Uint8Array,
  ctx: InspectionContext,
): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = 0;
  let boxCount = 0;

  while (cursor < bytes.length) {
    if (++boxCount > MAX_BOXES) {
      throw new Error("ISOBMFF top-level box limit exceeded");
    }
    const box = readBox(bytes, view, cursor, bytes.length);
    cursor = box.end;

    if (box.type === "meta") {
      inspectMetaBox(bytes, view, box, ctx);
    } else if (box.type === "uuid") {
      inspectUuidBox(bytes, box, ctx);
    } else if (box.type === "c2pa") {
      ctx.addField(
        "C2PA candidate",
        box.type,
        "ISOBMFF C2PA box present; cryptographic signature not validated",
      );
    } else if (box.type === "jumb") {
      recordIsoBmffJumb(
        parseJumbfDescription(
          bytes.subarray(box.start + box.headerSize, box.end),
        ),
        "jumb",
        "box",
        ctx,
      );
    } else if (box.type === "moov") {
      ctx.markPartial(
        "ISOBMFF sequence container (moov) metadata tracks were not fully interpreted.",
      );
    } else if (
      box.type !== "ftyp" &&
      box.type !== "mdat" &&
      box.type !== "free" &&
      box.type !== "skip"
    ) {
      ctx.markPartial();
      ctx.addField(
        "Unparsed ISOBMFF",
        box.type,
        `${box.end - box.start - box.headerSize} bytes`,
      );
    }
  }
}
