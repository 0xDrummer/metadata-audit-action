import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { auditFiles, type AuditPolicy, type AuditResult } from "./audit";
import {
  formatAnnotation,
  parseBooleanInput,
  parsePathListInput,
  parsePositiveIntInput,
  readInput,
  writeOutputs,
  writeStepSummary,
} from "./github-actions";
import { discoverImageFiles, writeSafeWorkspaceJson } from "./scanner";
import { renderStepSummary } from "./summary";

export { inspectImage, detectFormat, crc32, inflateText } from "./engine/index";
export type {
  BinaryInput,
  ImageFormat,
  InspectOptions,
  InspectionReport,
  InspectionStatus,
  InspectionSummary,
  MetadataField,
} from "./engine/types";
export {
  analyzeInspectionReport,
  auditFiles,
  type AuditPolicy,
  type AuditResult,
  type AuditTotals,
  type FileAuditFindings,
  type FileAuditResult,
} from "./audit";
export {
  escapeCommandData,
  escapeCommandProperty,
  formatAnnotation,
  parseBooleanInput,
  parsePathListInput,
  parsePositiveIntInput,
  readInput,
  writeOutputs,
  writeStepSummary,
} from "./github-actions";
export {
  discoverImageFiles,
  resolveSafeWorkspacePath,
  writeSafeWorkspaceJson,
  SKIPPED_DIRECTORY_NAMES,
  SUPPORTED_IMAGE_EXTENSIONS,
  type DiscoveredFile,
  type DiscoveryResult,
  type SafeWorkspacePath,
  type WriteSafeWorkspaceJsonOptions,
} from "./scanner";
export { escapeMarkdownCell, renderStepSummary, type StepSummaryContext } from "./summary";

const DEFAULT_MAX_FILES = 500;
const MAX_ALLOWED_FILES = 100_000;
const DEFAULT_MAX_FILE_BYTES = 30 * 1024 * 1024; // 31,457,280 bytes (30 MiB)
const MAX_ALLOWED_FILE_BYTES = 512 * 1024 * 1024; // 512 MiB ceiling

const NON_CRYPTO_DISCLAIMER =
  "Container inspection only. Zero image uploads and zero network calls. No cryptographic C2PA signature or trust-chain validation (use c2patool), no AI probability scoring, and no invisible-watermark detection (e.g., SynthID).";

export interface RunActionOptions {
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  log?: (line: string) => void;
}

export interface RunActionOutcome {
  exitCode: number;
  outputs: Record<string, string>;
  audit: AuditResult | null;
  summaryMarkdown: string | null;
  error: string | null;
}

export function runAction(options?: RunActionOptions): RunActionOutcome {
  const env = options?.env ?? process.env;
  const log = options?.log ?? ((line: string) => console.log(line));
  const workspaceRoot = env.GITHUB_WORKSPACE?.trim() || options?.cwd || process.cwd();

  try {
    const rawPaths = readInput("paths", env, ".");
    const paths = parsePathListInput(rawPaths);
    const maxFiles = parsePositiveIntInput(
      "max-files",
      readInput("max-files", env, String(DEFAULT_MAX_FILES)),
      DEFAULT_MAX_FILES,
      1,
      MAX_ALLOWED_FILES,
    );
    const maxFileBytes = parsePositiveIntInput(
      "max-file-bytes",
      readInput("max-file-bytes", env, String(DEFAULT_MAX_FILE_BYTES)),
      DEFAULT_MAX_FILE_BYTES,
      1,
      MAX_ALLOWED_FILE_BYTES,
    );

    const policy: AuditPolicy = {
      maxFileBytes,
      failOnGps: parseBooleanInput(
        "fail-on-gps",
        readInput("fail-on-gps", env, "true"),
        true,
      ),
      failOnAiPrompt: parseBooleanInput(
        "fail-on-ai-prompt",
        readInput("fail-on-ai-prompt", env, "false"),
        false,
      ),
      failOnCameraSerial: parseBooleanInput(
        "fail-on-camera-serial",
        readInput("fail-on-camera-serial", env, "false"),
        false,
      ),
      failOnPartial: parseBooleanInput(
        "fail-on-partial",
        readInput("fail-on-partial", env, "false"),
        false,
      ),
    };

    const shouldWriteSummary = parseBooleanInput(
      "write-summary",
      readInput("write-summary", env, "true"),
      true,
    );
    const jsonOutputInput = readInput("json-output", env, "");

    const discovery = discoverImageFiles(workspaceRoot, paths, maxFiles);
    const audit = auditFiles(discovery.files, policy);

    let reportPath = "";
    if (jsonOutputInput) {
      const reportPayload = {
        schemaVersion: "1.0.0",
        tool: "metadata-audit-action",
        disclaimer: NON_CRYPTO_DISCLAIMER,
        policy: {
          paths,
          maxFiles,
          maxFileBytes,
          failOnGps: policy.failOnGps,
          failOnAiPrompt: policy.failOnAiPrompt,
          failOnCameraSerial: policy.failOnCameraSerial,
          failOnPartial: policy.failOnPartial,
        },
        discovery: {
          skippedSymlinks: discovery.skippedSymlinks,
          skippedIgnoredDirs: discovery.skippedIgnoredDirs,
          truncatedByMaxFiles: discovery.truncatedByMaxFiles,
        },
        totals: audit.totals,
        failed: audit.failed,
        failureReasons: audit.failureReasons,
        files: audit.files,
      };
      reportPath = writeSafeWorkspaceJson(
        discovery.workspaceRoot,
        jsonOutputInput,
        reportPayload,
        {
          protectedRelPaths: new Set(discovery.files.map((f) => f.relPath)),
        },
      );
    }

    if (discovery.skippedSymlinks > 0) {
      log(
        formatAnnotation(
          "warning",
          `Safely skipped ${discovery.skippedSymlinks} symbolic link(s) without reading targets.`,
          { title: "Metadata Audit" },
        ),
      );
    }

    if (discovery.truncatedByMaxFiles) {
      log(
        formatAnnotation(
          "warning",
          `Reached max-files cap (${maxFiles}); remaining images in configured paths were not scanned.`,
          { title: "Metadata Audit" },
        ),
      );
    }

    for (const file of audit.files) {
      if (file.violations.length > 0) {
        const detail =
          file.status === "error" && file.notes.length > 0
            ? `${file.violations.join(", ")} (${file.notes[file.notes.length - 1]})`
            : file.violations.join(", ");
        log(
          formatAnnotation("error", `Metadata audit gate triggered: ${detail}`, {
            file: file.file,
            title: "Metadata Privacy & Integrity Audit",
          }),
        );
      }
    }

    const outputs: Record<string, string> = {
      "scanned-count": String(audit.totals.scannedCount),
      "gps-count": String(audit.totals.gpsCount),
      "ai-prompt-count": String(audit.totals.aiPromptCount),
      "camera-serial-count": String(audit.totals.cameraSerialCount),
      "c2pa-candidate-count": String(audit.totals.c2paCandidateCount),
      "partial-count": String(audit.totals.partialCount),
      failed: audit.failed ? "true" : "false",
      "report-path": reportPath,
    };

    writeOutputs(outputs, env);

    const summaryMarkdown = renderStepSummary({
      audit,
      policy,
      maxFiles,
      skippedSymlinks: discovery.skippedSymlinks,
      truncatedByMaxFiles: discovery.truncatedByMaxFiles,
      reportPath,
    });

    if (shouldWriteSummary) {
      writeStepSummary(summaryMarkdown, env);
    }

    log(
      `Metadata audit complete: scanned=${audit.totals.scannedCount}, gps=${audit.totals.gpsCount}, aiPrompt=${audit.totals.aiPromptCount}, cameraSerial=${audit.totals.cameraSerialCount}, c2paCandidates=${audit.totals.c2paCandidateCount}, partial=${audit.totals.partialCount}, errors=${audit.totals.errorCount}, failed=${audit.failed}`,
    );

    if (audit.failed) {
      log(
        formatAnnotation("error", `Metadata audit failed: ${audit.failureReasons.join("; ")}`, {
          title: "Metadata Privacy & Integrity Audit",
        }),
      );
    }

    return {
      exitCode: audit.failed ? 1 : 0,
      outputs,
      audit,
      summaryMarkdown,
      error: audit.failed ? audit.failureReasons.join("; ") : null,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected metadata audit error";
    const fallbackOutputs: Record<string, string> = {
      "scanned-count": "0",
      "gps-count": "0",
      "ai-prompt-count": "0",
      "camera-serial-count": "0",
      "c2pa-candidate-count": "0",
      "partial-count": "0",
      failed: "true",
      "report-path": "",
    };
    try {
      writeOutputs(fallbackOutputs, env);
    } catch {
      // Ignore secondary output write errors when reporting fatal input/security errors.
    }
    log(formatAnnotation("error", message, { title: "Metadata Audit Error" }));
    return {
      exitCode: 1,
      outputs: fallbackOutputs,
      audit: null,
      summaryMarkdown: null,
      error: message,
    };
  }
}

function isMainModule(): boolean {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  try {
    const entryUrl = pathToFileURL(realpathSync(resolve(argv1))).href;
    const selfUrl = pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href;
    return entryUrl === selfUrl;
  } catch {
    return false;
  }
}

if (isMainModule()) {
  const outcome = runAction();
  process.exitCode = outcome.exitCode;
}
