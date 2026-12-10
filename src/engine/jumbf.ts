import { decodeText, toHex } from "./utils";

/**
 * Official C2PA JUMBF content-type UUIDs (ISO/IEC 19566-5 base UUID with C2PA FourCC prefix):
 * - c2pa (Manifest Store):  63327061-0011-0010-8000-00aa00389b71 (requires "c2pa" label for store identity)
 * - c2ma (Manifest):        63326d61-0011-0010-8000-00aa00389b71 (standalone standard manifest)
 * - c2um (Update Manifest): 6332756d-0011-0010-8000-00aa00389b71 (standalone update manifest)
 */
const C2PA_MANIFEST_STORE_UUID = "6332706100110010800000aa00389b71";
const C2PA_STANDARD_MANIFEST_UUID = "63326d6100110010800000aa00389b71";
const C2PA_UPDATE_MANIFEST_UUID = "6332756d00110010800000aa00389b71";

const MAX_JUMBF_LABEL_BYTES = 128;

export type C2paJumbfKind =
  | "manifest-store"
  | "manifest-store-unlabeled"
  | "standalone-manifest"
  | "standalone-update-manifest"
  | "non-c2pa";

export interface JumbfDescription {
  /** Exact structural C2PA JUMBF classification derived from the `jumd` UUID and label. */
  c2paKind: C2paJumbfKind;
  /** Lowercase 32-char hex content-type UUID from the `jumd` box. */
  typeUuid: string;
  /** Optional UTF-8 label declared by `jumd` toggles bit 0x02. */
  label: string | null;
}

export type JumbfDescriptionResult =
  | { status: "ok"; description: JumbfDescription }
  | { status: "incomplete" }
  | { status: "missing" };

export type ParsedApp11Segment =
  | { kind: "not-jumbf" }
  | {
      kind: "jumbf";
      boxInstance: number;
      packetSequence: number;
      descriptionResult: JumbfDescriptionResult | null;
      hasTrailingBytesOutsideBox: boolean;
    };

function classifyC2paKind(
  typeUuid: string,
  label: string | null,
): C2paJumbfKind {
  if (typeUuid === C2PA_MANIFEST_STORE_UUID) {
    return label === "c2pa" ? "manifest-store" : "manifest-store-unlabeled";
  }
  if (typeUuid === C2PA_STANDARD_MANIFEST_UUID) {
    return "standalone-manifest";
  }
  if (typeUuid === C2PA_UPDATE_MANIFEST_UUID) {
    return "standalone-update-manifest";
  }
  return "non-c2pa";
}

/**
 * Inspect the leading `jumd` (JUMBF Description) child box inside a `jumb` superbox payload.
 * Distinguishes a complete `jumd` box ("ok"), a truncated/fragmented `jumd` box ("incomplete"),
 * and a missing/non-`jumd` leading child ("missing").
 */
export function parseJumbfDescription(
  jumbBody: Uint8Array,
): JumbfDescriptionResult {
  if (jumbBody.length === 0) return { status: "missing" };
  if (jumbBody.length < 8) return { status: "incomplete" };

  const view = new DataView(
    jumbBody.buffer,
    jumbBody.byteOffset,
    jumbBody.byteLength,
  );
  const size32 = view.getUint32(0);
  const childType = decodeText(jumbBody.subarray(4, 8));
  if (childType !== "jumd") return { status: "missing" };

  let headerSize = 8;
  let declaredEnd: number;

  if (size32 === 1) {
    if (jumbBody.length < 16) return { status: "incomplete" };
    const bigSize = view.getBigUint64(8);
    if (bigSize < 16n || bigSize > BigInt(Number.MAX_SAFE_INTEGER)) {
      return { status: "incomplete" };
    }
    headerSize = 16;
    declaredEnd = Number(bigSize);
  } else if (size32 === 0) {
    declaredEnd = jumbBody.length;
  } else {
    if (size32 < 8) return { status: "incomplete" };
    declaredEnd = size32;
  }

  // If the declared jumd box extends beyond this packet/slice, the description is fragmented/truncated.
  if (declaredEnd > jumbBody.length) {
    return { status: "incomplete" };
  }

  // jumd payload requires 16-byte Type UUID + 1-byte toggles field.
  if (headerSize + 17 > declaredEnd) {
    return { status: "incomplete" };
  }

  const typeUuid = toHex(jumbBody.subarray(headerSize, headerSize + 16));
  const toggles = jumbBody[headerSize + 16];

  let label: string | null = null;
  if ((toggles & 0x02) !== 0) {
    const labelStart = headerSize + 17;
    if (labelStart >= declaredEnd) {
      return { status: "incomplete" };
    }
    const scanEnd = Math.min(declaredEnd, labelStart + MAX_JUMBF_LABEL_BYTES);
    let labelEnd = labelStart;
    while (labelEnd < scanEnd && jumbBody[labelEnd] !== 0) {
      labelEnd++;
    }
    // A declared JUMBF label must be NUL-terminated within the jumd box.
    if (labelEnd >= declaredEnd || jumbBody[labelEnd] !== 0) {
      return { status: "incomplete" };
    }
    if (labelEnd > labelStart) {
      label = decodeText(jumbBody.subarray(labelStart, labelEnd));
    }
  }

  return {
    status: "ok",
    description: {
      c2paKind: classifyC2paKind(typeUuid, label),
      typeUuid,
      label,
    },
  };
}

/**
 * Discriminate JPEG XT JUMBF (`CI = "JP"`, `TBox = "jumb"`) APP11 segments from unrelated
 * generic APP11 payloads. Multi-segment APP11 packets are grouped by `En` (boxInstance),
 * and the leading `jumd` description box is inspected on sequence packet `Z = 1` within
 * the enclosing box's declared LBox/XLBox bounds without full multi-packet byte-stream reassembly.
 */
export function parseJpegApp11Segment(data: Uint8Array): ParsedApp11Segment {
  // Minimum JPEG XT APP11 JUMBF packet header: CI(2) + En(2) + Z(4) + LBox(4) + TBox(4) = 16 bytes
  if (data.length < 16) {
    return { kind: "not-jumbf" };
  }
  // Common Identifier must be ASCII "JP" (0x4A 0x50) per ISO/IEC 19566-5
  if (data[0] !== 0x4a || data[1] !== 0x50) {
    return { kind: "not-jumbf" };
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const boxInstance = view.getUint16(2);
  const packetSequence = view.getUint32(4);
  const lbox = view.getUint32(8);
  const tbox = decodeText(data.subarray(12, 16));

  // Packet sequence Z is 1-based in ISO/IEC 19566-5; TBox must be "jumb"
  if (packetSequence < 1 || tbox !== "jumb") {
    return { kind: "not-jumbf" };
  }

  const boxStart = 8; // LBox + TBox starts at byte 8 of the APP11 segment payload
  let bodyStart = 16;
  let declaredBoxEnd = data.length;

  if (lbox === 1) {
    if (data.length < 24) {
      return { kind: "not-jumbf" };
    }
    const xlbox = view.getBigUint64(16);
    if (xlbox < 16n) {
      return { kind: "not-jumbf" };
    }
    bodyStart = 24;
    declaredBoxEnd =
      xlbox > BigInt(Number.MAX_SAFE_INTEGER - boxStart)
        ? data.length
        : Math.min(data.length, boxStart + Number(xlbox));
  } else if (lbox === 0) {
    declaredBoxEnd = data.length;
  } else {
    if (lbox < 8) {
      return { kind: "not-jumbf" };
    }
    declaredBoxEnd = Math.min(data.length, boxStart + lbox);
  }

  const boundedBody = data.subarray(bodyStart, Math.max(bodyStart, declaredBoxEnd));
  const descriptionResult =
    packetSequence === 1 ? parseJumbfDescription(boundedBody) : null;

  return {
    kind: "jumbf",
    boxInstance,
    packetSequence,
    descriptionResult,
    hasTrailingBytesOutsideBox: declaredBoxEnd < data.length,
  };
}
