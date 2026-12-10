import { detectIsoBmffFormat, inspectIsoBmff } from "./isobmff";
import {
  parseJpegApp11Segment,
  type JumbfDescriptionResult,
} from "./jumbf";
import { parseTiff } from "./tiff";
import type {
  BinaryInput,
  ImageFormat,
  InspectOptions,
  InspectionContext,
  InspectionReport,
  InspectionSummary,
  MetadataField,
  ResolvedInspectOptions,
} from "./types";
import {
  checkBounds,
  crc32,
  decodeText,
  inflateText,
  toUint8Array,
} from "./utils";
import { parsePhotoshopApp13, recordXmpPacket } from "./xmp-iptc";

export { crc32, inflateText };
export type {
  BinaryInput,
  Field,
  ImageFormat,
  InspectOptions,
  Inspection,
  InspectionReport,
  InspectionStatus,
  InspectionSummary,
  MetadataField,
} from "./types";

const DEFAULT_OPTIONS: ResolvedInspectOptions = {
  maxFileBytes: 30 * 1024 * 1024,
  maxFields: 512,
  maxValueLength: 4096,
  maxInflateBytes: 1024 * 1024,
};

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const STANDARD_PNG_CHUNKS = new Set([
  "IHDR",
  "IDAT",
  "IEND",
  "PLTE",
  "tRNS",
  "sRGB",
  "gAMA",
  "cHRM",
  "pHYs",
]);
const STANDARD_WEBP_CHUNKS = new Set([
  "EXIF",
  "XMP ",
  "VP8 ",
  "VP8L",
  "VP8X",
  "ALPH",
]);

const SCOPE_DISCLAIMER =
  "Container inspection only. No AI probability scoring, invisible-watermark detection (e.g., SynthID), alpha-channel steganography inspection, or cryptographic C2PA signature validation.";

function formatByteLimit(maxBytes: number): string {
  if (maxBytes >= 1024 * 1024 && maxBytes % (1024 * 1024) === 0) {
    return `${maxBytes / (1024 * 1024)} MiB`;
  }
  return `${maxBytes.toLocaleString("en-US")} bytes`;
}

function resolveOptions(options?: InspectOptions): ResolvedInspectOptions {
  return {
    maxFileBytes: options?.maxFileBytes ?? DEFAULT_OPTIONS.maxFileBytes,
    maxFields: options?.maxFields ?? DEFAULT_OPTIONS.maxFields,
    maxValueLength: options?.maxValueLength ?? DEFAULT_OPTIONS.maxValueLength,
    maxInflateBytes:
      options?.maxInflateBytes ?? DEFAULT_OPTIONS.maxInflateBytes,
  };
}

/** Detect supported container format from magic bytes without parsing metadata. */
export function detectFormat(input: BinaryInput): ImageFormat {
  const bytes = toUint8Array(input);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "jpeg";
  }
  if (
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, idx) => bytes[idx] === byte)
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    decodeText(bytes.subarray(0, 4)) === "RIFF" &&
    decodeText(bytes.subarray(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  const isoFormat = detectIsoBmffFormat(bytes);
  if (isoFormat) {
    return isoFormat;
  }
  return "unknown";
}

function inspectJpeg(bytes: Uint8Array, ctx: InspectionContext): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 2;
  let ended = false;
  const jumbfBoxes = new Map<
    number,
    { segments: number; descriptionResult: JumbfDescriptionResult | null }
  >();

  while (p < bytes.length) {
    checkBounds(bytes.length, p, 2);
    if (bytes[p++] !== 0xff) {
      throw new Error("Invalid JPEG marker");
    }
    while (p < bytes.length && bytes[p] === 0xff) p++;
    checkBounds(bytes.length, p, 1);
    const marker = bytes[p++];

    if (marker === 0xd9) {
      ended = true;
      break;
    }

    if (marker === 0xda) {
      checkBounds(bytes.length, p, 2);
      const scanHeader = view.getUint16(p);
      if (scanHeader < 6) {
        throw new Error("Invalid JPEG scan header");
      }
      checkBounds(bytes.length, p, scanHeader);
      p += scanHeader;
      // Scan entropy until an unescaped marker so progressive scans and post-scan metadata are inspected.
      while (p < bytes.length) {
        if (bytes[p] !== 0xff) {
          p++;
          continue;
        }
        const markerStart = p;
        while (p < bytes.length && bytes[p] === 0xff) p++;
        checkBounds(bytes.length, p, 1);
        if (bytes[p] === 0x00 || (bytes[p] >= 0xd0 && bytes[p] <= 0xd7)) {
          p++;
          continue;
        }
        p = markerStart;
        break;
      }
      continue;
    }

    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    checkBounds(bytes.length, p, 2);
    const segmentLength = view.getUint16(p);
    if (segmentLength < 2) {
      throw new Error("Invalid JPEG segment");
    }
    checkBounds(bytes.length, p, segmentLength);
    const data = bytes.subarray(p + 2, p + segmentLength);
    const headerPreview = decodeText(data.subarray(0, Math.min(data.length, 64)));

    if (marker === 0xe1 && headerPreview.startsWith("Exif\0\0")) {
      parseTiff(data.subarray(6), ctx);
    } else if (
      marker === 0xe1 &&
      headerPreview.startsWith("http://ns.adobe.com/xap/1.0/\0")
    ) {
      recordXmpPacket(decodeText(data.subarray(29)), ctx);
    } else if (
      marker === 0xe1 &&
      headerPreview.startsWith("http://ns.adobe.com/xmp/extension/\0")
    ) {
      const xmlOffset = data.length > 75 ? 75 : 35;
      recordXmpPacket(decodeText(data.subarray(xmlOffset)), ctx, "ExtendedPacket");
    } else if (marker === 0xe1 && headerPreview.includes("xap")) {
      recordXmpPacket(decodeText(data), ctx);
    } else if (marker === 0xeb) {
      const parsed = parseJpegApp11Segment(data);
      if (parsed.kind === "not-jumbf") {
        ctx.markPartial();
        ctx.addField("Unparsed JPEG", "APP11", `${data.length} bytes`);
      } else {
        const entry = jumbfBoxes.get(parsed.boxInstance) ?? {
          segments: 0,
          descriptionResult: null,
        };
        entry.segments++;
        if (parsed.packetSequence === 1) {
          entry.descriptionResult = parsed.descriptionResult;
        }
        if (parsed.hasTrailingBytesOutsideBox) {
          ctx.markPartial(
            "JPEG APP11 segment contains trailing bytes outside the enclosing JUMBF box's declared length.",
          );
        }
        jumbfBoxes.set(parsed.boxInstance, entry);
      }
    } else if (marker === 0xed) {
      parsePhotoshopApp13(data, ctx);
    } else if (marker === 0xfe) {
      ctx.addField("Comment", "JPEG", decodeText(data));
    } else if (marker >= 0xe1 && marker <= 0xef) {
      ctx.markPartial();
      ctx.addField("Unparsed JPEG", `APP${marker - 0xe0}`, `${data.length} bytes`);
    }

    p += segmentLength;
  }

  if (!ended) {
    throw new Error("Truncated JPEG");
  }
  for (const entry of jumbfBoxes.values()) {
    const segLabel =
      entry.segments === 1
        ? "1 APP11 segment"
        : `${entry.segments} APP11 segments grouped by En; sequence-1 jumd header inspected without payload reassembly`;
    const res = entry.descriptionResult;
    if (!res || res.status === "missing") {
      ctx.markPartial(
        "JPEG XT APP11 JUMBF sequence-1 jumd description box was missing; multi-segment payloads are grouped by En without byte-stream reassembly.",
      );
      ctx.addField(
        "JUMBF",
        "APP11",
        `JPEG XT JUMBF box present (missing sequence-1 jumd description box; ${segLabel})`,
      );
    } else if (res.status === "incomplete") {
      ctx.markPartial(
        "JPEG XT APP11 JUMBF description box (jumd) was incomplete or fragmented across packets; payloads are not byte-reassembled.",
      );
      ctx.addField(
        "JUMBF",
        "APP11",
        `JPEG XT JUMBF box present (incomplete or fragmented jumd description box in sequence 1; ${segLabel})`,
      );
    } else {
      const desc = res.description;
      if (desc.c2paKind === "manifest-store") {
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `C2PA JUMBF manifest store marker present (${segLabel}; cryptographic signature not validated)`,
        );
      } else if (desc.c2paKind === "manifest-store-unlabeled") {
        ctx.markPartial(
          'C2PA manifest-store UUID found in JPEG APP11 without the standard "c2pa" JUMBF label.',
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `C2PA manifest-store UUID present without standard "c2pa" label (${desc.label ? `label "${desc.label}"; ` : ""}${segLabel}; cryptographic signature not validated)`,
        );
      } else if (desc.c2paKind === "standalone-manifest") {
        ctx.markPartial(
          "Standalone C2PA JUMBF manifest (c2ma) found without a C2PA manifest store wrapper.",
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `Standalone C2PA JUMBF manifest marker present without manifest store wrapper (${segLabel}; cryptographic signature not validated)`,
        );
      } else if (desc.c2paKind === "standalone-update-manifest") {
        ctx.markPartial(
          "Standalone C2PA JUMBF update manifest (c2um) found without a C2PA manifest store wrapper.",
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `Standalone C2PA JUMBF update manifest marker present without manifest store wrapper (${segLabel}; cryptographic signature not validated)`,
        );
      } else {
        ctx.markPartial(
          "Non-C2PA JPEG XT JUMBF box payload was not interpreted.",
        );
        ctx.addField(
          "JUMBF",
          "APP11",
          `JPEG XT JUMBF box present (non-C2PA, type ${desc.typeUuid}${desc.label ? `, label "${desc.label}"` : ""}; ${segLabel})`,
        );
      }
    }
  }
  if (p !== bytes.length) {
    ctx.markPartial("Bytes after JPEG EOI were not interpreted.");
    ctx.addField("Unparsed JPEG", "Trailer", `${bytes.length - p} trailing bytes`);
  }
}

function inspectPng(bytes: Uint8Array, ctx: InspectionContext): void {
  checkBounds(bytes.length, 0, 8);
  if (!PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
    throw new Error("Invalid PNG signature");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8;
  let ended = false;

  while (p < bytes.length) {
    checkBounds(bytes.length, p, 12);
    const chunkLength = view.getUint32(p);
    const chunkType = decodeText(bytes.subarray(p + 4, p + 8));
    checkBounds(bytes.length, p, chunkLength + 12);

    const expectedCrc = view.getUint32(p + 8 + chunkLength);
    if (crc32(bytes.subarray(p + 4, p + 8 + chunkLength)) !== expectedCrc) {
      throw new Error("PNG CRC mismatch");
    }

    const data = bytes.subarray(p + 8, p + 8 + chunkLength);

    if (chunkType === "eXIf") {
      parseTiff(data, ctx);
    } else if (chunkType === "tEXt" || chunkType === "iTXt" || chunkType === "zTXt") {
      const separator = data.indexOf(0);
      if (separator < 1 || separator > 79) {
        throw new Error("Invalid PNG text keyword");
      }
      const keyword = decodeText(data.subarray(0, separator));
      let content = data.subarray(separator + 1);
      let compressed = chunkType === "zTXt";

      if (chunkType === "zTXt") {
        if (content.length < 1 || content[0] !== 0) {
          throw new Error("Unsupported PNG compression method");
        }
        content = content.subarray(1);
      } else if (chunkType === "iTXt") {
        if (content.length < 4 || content[0] > 1 || content[1] !== 0) {
          throw new Error("Invalid iTXt flags");
        }
        compressed = content[0] === 1;
        const languageEnd = content.indexOf(0, 2);
        const translatedEnd =
          languageEnd >= 0 ? content.indexOf(0, languageEnd + 1) : -1;
        if (languageEnd < 0 || translatedEnd < 0) {
          throw new Error("Invalid iTXt language fields");
        }
        content = content.subarray(translatedEnd + 1);
      }

      if (compressed) {
        try {
          content = inflateText(content, ctx.options.maxInflateBytes);
        } catch (error) {
          ctx.markPartial(
            error instanceof Error ? error.message : "Text expansion failed",
          );
          ctx.addField(
            "PNG",
            keyword,
            "Compressed text present; expansion could not complete",
          );
          content = new Uint8Array();
        }
      }

      if (content.length > 0) {
        const text = decodeText(content);
        if (keyword === "XML:com.adobe.xmp") {
          recordXmpPacket(text, ctx);
        } else {
          ctx.addField("PNG", keyword, text);
        }
      }
    } else if (chunkType === "tIME" && data.length === 7) {
      const timeView = new DataView(
        data.buffer,
        data.byteOffset,
        data.byteLength,
      );
      const year = timeView.getUint16(0);
      const month = String(data[2]).padStart(2, "0");
      const day = String(data[3]).padStart(2, "0");
      const hour = String(data[4]).padStart(2, "0");
      const minute = String(data[5]).padStart(2, "0");
      const second = String(data[6]).padStart(2, "0");
      ctx.addField(
        "PNG",
        "tIME",
        `${year}-${month}-${day}T${hour}:${minute}:${second}Z`,
      );
    } else if (chunkType === "caBX") {
      ctx.addField(
        "C2PA candidate",
        "caBX",
        "C2PA caBX chunk present; cryptographic signature not validated",
      );
    } else if (!STANDARD_PNG_CHUNKS.has(chunkType)) {
      ctx.markPartial();
      ctx.addField("Unparsed PNG", chunkType, `${chunkLength} bytes`);
    }

    p += chunkLength + 12;
    if (chunkType === "IEND") {
      ended = true;
      break;
    }
  }

  if (!ended) {
    throw new Error("Missing PNG end chunk");
  }
  if (p !== bytes.length) {
    ctx.markPartial("Trailing data exists after PNG IEND chunk.");
  }
}

function inspectWebp(bytes: Uint8Array, ctx: InspectionContext): void {
  checkBounds(bytes.length, 0, 12);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) + 8 !== bytes.length) {
    throw new Error("Invalid WebP length");
  }

  let p = 12;
  while (p < bytes.length) {
    checkBounds(bytes.length, p, 8);
    const chunkType = decodeText(bytes.subarray(p, p + 4));
    const chunkLength = view.getUint32(p + 4, true);
    const paddedLength = chunkLength + (chunkLength % 2);
    checkBounds(bytes.length, p + 8, paddedLength);

    const data = bytes.subarray(p + 8, p + 8 + chunkLength);
    if (chunkType === "EXIF") {
      const hasExifHeader =
        data.length >= 6 && decodeText(data.subarray(0, 6)) === "Exif\0\0";
      parseTiff(hasExifHeader ? data.subarray(6) : data, ctx);
    } else if (chunkType === "XMP ") {
      recordXmpPacket(decodeText(data), ctx);
    } else if (chunkType === "C2PA") {
      ctx.addField(
        "C2PA candidate",
        "C2PA",
        "WebP C2PA RIFF chunk present; cryptographic signature not validated",
      );
    } else if (!STANDARD_WEBP_CHUNKS.has(chunkType)) {
      ctx.markPartial();
      ctx.addField("Unparsed WebP", chunkType, `${chunkLength} bytes`);
    }

    p += 8 + paddedLength;
  }
}

function buildSummary(fields: MetadataField[]): InspectionSummary {
  const hasExif = fields.some(
    (f) => f.group === "EXIF" || f.group === "EXIF thumbnail",
  );
  const hasGps = fields.some((f) => f.group === "GPS");
  const hasXmp = fields.some((f) => f.group === "XMP");
  const hasIptc = fields.some(
    (f) => f.group === "IPTC" || f.group === "IPTC/Photoshop",
  );
  const hasC2paCandidate = fields.some((f) => f.group === "C2PA candidate");

  const digitalSourceField = fields.find(
    (f) => f.group === "IPTC" && f.tag === "DigitalSourceType",
  );
  const digitalSourceType = digitalSourceField ? digitalSourceField.value : null;

  const aiSignals = new Set<string>();
  const provenance = new Set<string>();

  const hasComfy = fields.some(
    (f) =>
      f.group === "PNG" &&
      (f.tag === "workflow" || f.tag === "prompt") &&
      f.value.trimStart().startsWith("{"),
  );
  if (hasComfy) {
    aiSignals.add("ComfyUI (PNG workflow/prompt JSON)");
  }

  const hasA1111 = fields.some(
    (f) =>
      (f.group === "PNG" && f.tag === "parameters") ||
      (f.group === "EXIF" &&
        f.tag === "UserComment" &&
        f.value.includes("Steps:") &&
        f.value.includes("Sampler:")),
  );
  if (hasA1111) {
    aiSignals.add("AUTOMATIC1111 / SD WebUI (generation parameters)");
  }

  const hasNovelAi = fields.some(
    (f) =>
      f.group === "PNG" &&
      ((f.tag === "Software" && /novelai/i.test(f.value)) ||
        (f.tag === "Source" && /novelai/i.test(f.value))),
  );
  if (hasNovelAi) {
    aiSignals.add("NovelAI (PNG text chunks)");
  }

  if (digitalSourceType) {
    const shortCode = digitalSourceType.split("/").pop() || digitalSourceType;
    provenance.add(`IPTC DigitalSourceType (${shortCode})`);
    if (/algorithmic|synthetic/i.test(digitalSourceType)) {
      aiSignals.add(`IPTC DigitalSourceType (${shortCode})`);
    }
  }

  if (hasC2paCandidate) {
    const c2paFields = fields.filter((f) => f.group === "C2PA candidate");
    const hasStandaloneManifest = c2paFields.some((f) =>
      f.value.startsWith("Standalone C2PA JUMBF manifest marker"),
    );
    const hasStandaloneUpdate = c2paFields.some((f) =>
      f.value.startsWith("Standalone C2PA JUMBF update manifest marker"),
    );
    const hasUnlabeledStore = c2paFields.some((f) =>
      f.value.includes('without standard "c2pa" label'),
    );
    const hasStandardStoreOrContainer = c2paFields.some(
      (f) =>
        !f.value.startsWith("Standalone C2PA JUMBF ") &&
        !f.value.includes('without standard "c2pa" label'),
    );

    if (hasStandardStoreOrContainer) {
      provenance.add("C2PA/JUMBF container marker (signature not validated)");
    }
    if (hasUnlabeledStore) {
      provenance.add(
        'C2PA manifest-store UUID without standard "c2pa" label (signature not validated)',
      );
    }
    if (hasStandaloneManifest) {
      provenance.add(
        "Standalone C2PA JUMBF manifest marker without manifest store wrapper (signature not validated)",
      );
    }
    if (hasStandaloneUpdate) {
      provenance.add(
        "Standalone C2PA JUMBF update manifest marker without manifest store wrapper (signature not validated)",
      );
    }
  }

  const hasXmpC2paReference = fields.some(
    (f) => f.group === "XMP" && f.tag === "C2PAReference",
  );
  if (hasXmpC2paReference) {
    provenance.add(
      "XMP C2PA reference (not an embedded JUMBF container box; signature not validated)",
    );
  }

  const aiGeneratorSignals = Array.from(aiSignals);
  const provenanceSignals = Array.from(provenance);

  return {
    hasExif,
    hasGps,
    hasXmp,
    hasIptc,
    hasC2paCandidate,
    hasAiGeneratorMetadata: aiGeneratorSignals.length > 0,
    aiGeneratorSignals,
    provenanceSignals,
    digitalSourceType,
    fieldCount: fields.length,
  };
}

/**
 * Inspect image metadata locally without modifying bytes or making network requests.
 * Supports JPEG, PNG, WebP, AVIF, and HEIC/HEIF containers in browsers and Node.js.
 */
export function inspectImage(
  input: BinaryInput,
  options?: InspectOptions,
): InspectionReport {
  const bytes = toUint8Array(input);
  const resolved = resolveOptions(options);
  const format = detectFormat(bytes);
  const fields: MetadataField[] = [];
  const notes: string[] = [];
  let partial = false;

  const addNote = (note: string) => {
    if (note && !notes.includes(note)) {
      notes.push(note);
    }
  };

  const ctx: InspectionContext = {
    options: resolved,
    fields,
    notes,
    markPartial: (note?: string) => {
      partial = true;
      if (note) addNote(note);
    },
    addField: (group: string, tag: string, value: string) => {
      if (fields.length >= resolved.maxFields) {
        throw new Error("Field limit exceeded");
      }
      if (value.length > resolved.maxValueLength) {
        partial = true;
        addNote(
          `Some metadata values are truncated to ${resolved.maxValueLength} characters.`,
        );
      }
      fields.push({
        group,
        tag,
        value: value.slice(0, resolved.maxValueLength),
      });
    },
    addNote,
  };

  try {
    if (bytes.length > resolved.maxFileBytes) {
      throw new Error(
        `File exceeds ${formatByteLimit(resolved.maxFileBytes)} limit`,
      );
    }

    if (format === "jpeg") {
      inspectJpeg(bytes, ctx);
    } else if (format === "png") {
      inspectPng(bytes, ctx);
    } else if (format === "webp") {
      inspectWebp(bytes, ctx);
    } else if (format === "avif" || format === "heic") {
      inspectIsoBmff(bytes, ctx);
    } else {
      return {
        format: "unknown",
        byteLength: bytes.length,
        status: "partial",
        summary: buildSummary(fields),
        fields,
        notes: [
          "Unrecognized or unsupported image container format; no clean metadata verdict is available.",
        ],
      };
    }

    addNote(SCOPE_DISCLAIMER);

    return {
      format,
      byteLength: bytes.length,
      status: partial ? "partial" : "complete",
      summary: buildSummary(fields),
      fields,
      notes,
    };
  } catch (error) {
    return {
      format,
      byteLength: bytes.length,
      status: "error",
      summary: buildSummary(fields),
      fields,
      notes: [
        ...notes,
        error instanceof Error ? error.message : "Inspection failed",
      ],
    };
  }
}
