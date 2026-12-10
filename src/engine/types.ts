export type ImageFormat = "jpeg" | "png" | "webp" | "avif" | "heic" | "unknown";

export type InspectionStatus = "complete" | "partial" | "error";

export type BinaryInput = Uint8Array | ArrayBuffer | ArrayBufferView;

export interface MetadataField {
  /** Logical container or standard group (e.g. EXIF, GPS, XMP, IPTC, PNG, C2PA candidate). */
  group: string;
  /** Tag name, keyword, chunk type, or hex identifier. */
  tag: string;
  /** Bounded string representation of the field value. */
  value: string;
}

/** Backwards-compatible alias used across local tools. */
export type Field = MetadataField;

export interface InspectionSummary {
  hasExif: boolean;
  hasGps: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
  /**
   * True only when an embedded C2PA container marker is present (verified JPEG APP11 C2PA JUMBF
   * `jumd` UUID — distinguishing manifest store `c2pa` with `"c2pa"` label from unlabeled `c2pa`
   * UUID and standalone `c2ma`/`c2um` manifest markers — PNG `caBX`, WebP `C2PA` RIFF chunk,
   * or ISOBMFF C2PA `uuid`/`c2pa`/`jumb`). Unrelated APP11 segments, non-C2PA JUMBF boxes,
   * incomplete/fragmented `jumd` headers, and XMP text references do NOT set this to true.
   * Cryptographic signature is NOT validated.
   */
  hasC2paCandidate: boolean;
  /**
   * True when explicit AI generation or synthetic-origin metadata markers (PNG workflow/parameters,
   * EXIF UserComment SD parameters, or algorithmic/synthetic IPTC DigitalSourceType) appear in container metadata.
   * A generic C2PA/JUMBF marker alone does NOT set this to true because hardware cameras also embed C2PA.
   */
  hasAiGeneratorMetadata: boolean;
  /** Human-readable list of observed AI generator or synthetic-origin container markers. */
  aiGeneratorSignals: string[];
  /** Human-readable list of observed provenance signals (IPTC DigitalSourceType, embedded C2PA markers, and XMP C2PA references). */
  provenanceSignals: string[];
  /** Extracted IPTC DigitalSourceType value from XMP when present, otherwise null. */
  digitalSourceType: string | null;
  fieldCount: number;
}

/** Shared inspection contract used by local image, PDF, and video tools. */
export interface Inspection {
  status: InspectionStatus;
  fields: Field[];
  notes: string[];
  format?: ImageFormat;
  byteLength?: number;
  summary?: InspectionSummary;
}

export interface InspectionReport extends Inspection {
  format: ImageFormat;
  byteLength: number;
  status: InspectionStatus;
  summary: InspectionSummary;
  fields: MetadataField[];
  notes: string[];
}

export interface InspectOptions {
  /** Maximum accepted file byte length. Defaults to 30 MiB (31,457,280 bytes). */
  maxFileBytes?: number;
  /** Maximum metadata fields recorded before aborting. Defaults to 512. */
  maxFields?: number;
  /** Maximum characters stored per metadata field value before truncating and marking partial. Defaults to 4096. */
  maxValueLength?: number;
  /** Maximum compressed input and expanded output bytes for PNG zTXt/iTXt inflation. Defaults to 1 MiB (1,048,576 bytes). */
  maxInflateBytes?: number;
}

export interface ResolvedInspectOptions {
  maxFileBytes: number;
  maxFields: number;
  maxValueLength: number;
  maxInflateBytes: number;
}

export interface InspectionContext {
  readonly options: ResolvedInspectOptions;
  readonly fields: MetadataField[];
  readonly notes: string[];
  markPartial: (note?: string) => void;
  addField: (group: string, tag: string, value: string) => void;
  addNote: (note: string) => void;
}
