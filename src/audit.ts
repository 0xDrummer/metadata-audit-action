import { lstatSync, readFileSync } from "node:fs";
import { inspectImage } from "./engine/index";
import type { ImageFormat, InspectionReport, InspectionStatus } from "./engine/types";
import type { DiscoveredFile } from "./scanner";

export interface AuditPolicy {
  maxFileBytes: number;
  failOnGps: boolean;
  failOnAiPrompt: boolean;
  failOnCameraSerial: boolean;
  failOnPartial: boolean;
}

export interface FileAuditFindings {
  hasExif: boolean;
  hasGps: boolean;
  gpsTags: string[];
  hasCameraSerial: boolean;
  cameraSerialTags: string[];
  hasAiPrompt: boolean;
  aiPromptTags: string[];
  hasXmp: boolean;
  hasIptc: boolean;
  hasC2paCandidate: boolean;
  c2paMarkers: string[];
  hasAiGeneratorMetadata: boolean;
  aiGeneratorSignals: string[];
  provenanceSignals: string[];
  digitalSourceType: string | null;
  fieldCount: number;
}

export interface FileAuditResult {
  file: string;
  format: ImageFormat;
  byteLength: number;
  status: InspectionStatus;
  findings: FileAuditFindings;
  notes: string[];
  violations: string[];
}

export interface AuditTotals {
  scannedCount: number;
  gpsCount: number;
  aiPromptCount: number;
  cameraSerialCount: number;
  c2paCandidateCount: number;
  aiGeneratorCount: number;
  partialCount: number;
  errorCount: number;
}

export interface AuditResult {
  totals: AuditTotals;
  failed: boolean;
  failureReasons: string[];
  files: FileAuditResult[];
}

const CAMERA_SERIAL_TAGS = new Set(["BodySerialNumber", "LensSerialNumber"]);

function formatByteLimit(maxBytes: number): string {
  if (maxBytes >= 1024 * 1024 && maxBytes % (1024 * 1024) === 0) {
    return `${maxBytes / (1024 * 1024)} MiB`;
  }
  return `${maxBytes.toLocaleString("en-US")} bytes`;
}

function uniqueSorted(values: Iterable<string>): string[] {
  return Array.from(new Set(values)).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
}

/**
 * Derive privacy-leak flags and structural provenance inventory from a raw InspectionReport
 * without retaining raw EXIF/GPS/serial/prompt values in output artifacts.
 */
export function analyzeInspectionReport(
  relPath: string,
  report: InspectionReport,
  policy: AuditPolicy,
): FileAuditResult {
  const gpsTags: string[] = [];
  const cameraSerialTags: string[] = [];
  const aiPromptTags: string[] = [];
  const c2paMarkers: string[] = [];

  for (const field of report.fields) {
    if (field.group === "GPS") {
      gpsTags.push(field.tag);
    }

    if (
      (field.group === "EXIF" || field.group === "EXIF thumbnail") &&
      CAMERA_SERIAL_TAGS.has(field.tag) &&
      field.value.trim().length > 0
    ) {
      cameraSerialTags.push(field.tag);
    }

    if (
      field.group === "PNG" &&
      (field.tag === "prompt" || field.tag === "workflow") &&
      field.value.trimStart().startsWith("{")
    ) {
      aiPromptTags.push(`PNG:${field.tag}`);
    } else if (
      field.group === "PNG" &&
      field.tag === "parameters" &&
      field.value.trim().length > 0
    ) {
      aiPromptTags.push("PNG:parameters");
    } else if (
      field.group === "EXIF" &&
      field.tag === "UserComment" &&
      field.value.includes("Steps:") &&
      field.value.includes("Sampler:")
    ) {
      aiPromptTags.push("EXIF:UserComment");
    }

    if (field.group === "C2PA candidate") {
      c2paMarkers.push(`${field.tag}: ${field.value}`);
    }
  }

  const normalizedGpsTags = uniqueSorted(gpsTags);
  const normalizedSerialTags = uniqueSorted(cameraSerialTags);
  const normalizedPromptTags = uniqueSorted(aiPromptTags);
  const normalizedC2paMarkers = uniqueSorted(c2paMarkers);

  const hasGps = report.summary.hasGps;
  const hasCameraSerial = normalizedSerialTags.length > 0;
  const hasAiPrompt = normalizedPromptTags.length > 0;

  const violations: string[] = [];
  if (report.status === "error") {
    violations.push("read/parse/size error");
  }
  if (policy.failOnGps && hasGps) {
    violations.push("GPS metadata");
  }
  if (policy.failOnAiPrompt && hasAiPrompt) {
    violations.push("embedded AI prompt/workflow");
  }
  if (policy.failOnCameraSerial && hasCameraSerial) {
    violations.push("camera serial number");
  }
  if (policy.failOnPartial && report.status === "partial") {
    violations.push("partial inspection");
  }

  return {
    file: relPath,
    format: report.format,
    byteLength: report.byteLength,
    status: report.status,
    findings: {
      hasExif: report.summary.hasExif,
      hasGps,
      gpsTags: normalizedGpsTags,
      hasCameraSerial,
      cameraSerialTags: normalizedSerialTags,
      hasAiPrompt,
      aiPromptTags: normalizedPromptTags,
      hasXmp: report.summary.hasXmp,
      hasIptc: report.summary.hasIptc,
      hasC2paCandidate: report.summary.hasC2paCandidate,
      c2paMarkers: normalizedC2paMarkers,
      hasAiGeneratorMetadata: report.summary.hasAiGeneratorMetadata,
      aiGeneratorSignals: [...report.summary.aiGeneratorSignals],
      provenanceSignals: [...report.summary.provenanceSignals],
      digitalSourceType: report.summary.digitalSourceType,
      fieldCount: report.summary.fieldCount,
    },
    notes: [...report.notes],
    violations,
  };
}

function formatSafeFsError(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string" &&
    /^[A-Z0-9_]+$/.test((error as { code: string }).code)
  ) {
    return `${fallback} (${(error as { code: string }).code})`;
  }
  return fallback;
}

function buildTerminalErrorReport(
  byteLength: number,
  note: string,
): InspectionReport {
  return {
    format: "unknown",
    byteLength,
    status: "error",
    summary: {
      hasExif: false,
      hasGps: false,
      hasXmp: false,
      hasIptc: false,
      hasC2paCandidate: false,
      hasAiGeneratorMetadata: false,
      aiGeneratorSignals: [],
      provenanceSignals: [],
      digitalSourceType: null,
      fieldCount: 0,
    },
    fields: [],
    notes: [note],
  };
}

function inspectDiscoveredFile(
  file: DiscoveredFile,
  policy: AuditPolicy,
): FileAuditResult {
  let stat;
  try {
    stat = lstatSync(file.absPath);
  } catch (error) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        0,
        formatSafeFsError(error, "Unable to stat file"),
      ),
      policy,
    );
  }

  if (stat.isSymbolicLink() || !stat.isFile()) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        0,
        "Refused to read non-regular file or symbolic link.",
      ),
      policy,
    );
  }

  if (stat.size > policy.maxFileBytes) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        stat.size,
        `File exceeds ${formatByteLimit(policy.maxFileBytes)} limit (${stat.size} bytes)`,
      ),
      policy,
    );
  }

  let buffer: Buffer;
  try {
    buffer = readFileSync(file.absPath);
  } catch (error) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        stat.size,
        formatSafeFsError(error, "Unable to read file"),
      ),
      policy,
    );
  }

  const report = inspectImage(buffer, { maxFileBytes: policy.maxFileBytes });
  return analyzeInspectionReport(file.relPath, report, policy);
}

/**
 * Inspect all discovered image files locally and evaluate configured privacy/integrity gates.
 */
export function auditFiles(
  files: DiscoveredFile[],
  policy: AuditPolicy,
): AuditResult {
  const results: FileAuditResult[] = [];
  const totals: AuditTotals = {
    scannedCount: files.length,
    gpsCount: 0,
    aiPromptCount: 0,
    cameraSerialCount: 0,
    c2paCandidateCount: 0,
    aiGeneratorCount: 0,
    partialCount: 0,
    errorCount: 0,
  };

  for (const file of files) {
    const result = inspectDiscoveredFile(file, policy);
    results.push(result);

    if (result.findings.hasGps) totals.gpsCount++;
    if (result.findings.hasAiPrompt) totals.aiPromptCount++;
    if (result.findings.hasCameraSerial) totals.cameraSerialCount++;
    if (result.findings.hasC2paCandidate) totals.c2paCandidateCount++;
    if (result.findings.hasAiGeneratorMetadata) totals.aiGeneratorCount++;
    if (result.status === "partial") totals.partialCount++;
    if (result.status === "error") totals.errorCount++;
  }

  const failureReasons: string[] = [];
  if (totals.errorCount > 0) {
    failureReasons.push(
      `${totals.errorCount} file(s) failed reading, container parsing, or max-file-bytes limit`,
    );
  }
  if (policy.failOnGps && totals.gpsCount > 0) {
    failureReasons.push(
      `${totals.gpsCount} file(s) contain EXIF GPS coordinates (fail-on-gps=true)`,
    );
  }
  if (policy.failOnAiPrompt && totals.aiPromptCount > 0) {
    failureReasons.push(
      `${totals.aiPromptCount} file(s) contain embedded AI prompt/workflow chunks (fail-on-ai-prompt=true)`,
    );
  }
  if (policy.failOnCameraSerial && totals.cameraSerialCount > 0) {
    failureReasons.push(
      `${totals.cameraSerialCount} file(s) contain camera serial numbers (fail-on-camera-serial=true)`,
    );
  }
  if (policy.failOnPartial && totals.partialCount > 0) {
    failureReasons.push(
      `${totals.partialCount} file(s) returned partial inspection status (fail-on-partial=true)`,
    );
  }

  return {
    totals,
    failed: failureReasons.length > 0,
    failureReasons,
    files: results,
  };
}
