import type { AuditPolicy, AuditResult, FileAuditResult } from "./audit";

export interface StepSummaryContext {
  audit: AuditResult;
  policy: AuditPolicy;
  maxFiles: number;
  skippedSymlinks: number;
  truncatedByMaxFiles: boolean;
  reportPath: string;
}

const MAX_SUMMARY_ROWS = 200;

/**
 * Defensively escape any untrusted string (filenames, XMP/IPTC values, error notes)
 * before embedding into a GitHub Flavored Markdown table cell so raw HTML, Markdown
 * links/images, table cell separators, and newline breakouts cannot be injected.
 */
export function escapeMarkdownCell(value: string, maxLength = 240): string {
  const normalized = value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const clipped =
    normalized.length > maxLength
      ? `${normalized.slice(0, maxLength - 1)}…`
      : normalized;

  return clipped
    .replace(/\\/g, "\\\\")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\|/g, "\\|")
    .replace(/`/g, "\\`")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\*/g, "\\*")
    .replace(/_/g, "\\_")
    .replace(/~/g, "\\~")
    .replace(/#/g, "\\#");
}

function formatPrivacyFlags(file: FileAuditResult): string {
  const flags: string[] = [];
  if (file.findings.hasGps) {
    flags.push(`GPS (${file.findings.gpsTags.join(", ")})`);
  }
  if (file.findings.hasCameraSerial) {
    flags.push(`Camera Serial (${file.findings.cameraSerialTags.join(", ")})`);
  }
  if (file.findings.hasAiPrompt) {
    flags.push(`AI Prompt (${file.findings.aiPromptTags.join(", ")})`);
  }
  return flags.length > 0 ? escapeMarkdownCell(flags.join("; ")) : "None";
}

function formatProvenanceColumn(file: FileAuditResult): string {
  if (file.findings.provenanceSignals.length === 0) {
    return "None";
  }
  return escapeMarkdownCell(file.findings.provenanceSignals.join("; "));
}

function formatAiGeneratorColumn(file: FileAuditResult): string {
  if (file.findings.aiGeneratorSignals.length === 0) {
    return "None";
  }
  return escapeMarkdownCell(file.findings.aiGeneratorSignals.join("; "));
}

function formatStatusCell(file: FileAuditResult): string {
  if (file.violations.length > 0) {
    return escapeMarkdownCell(`${file.status} (FAIL: ${file.violations.join(", ")})`);
  }
  return escapeMarkdownCell(file.status);
}

function hasAnyNotableSignal(file: FileAuditResult): boolean {
  return (
    file.violations.length > 0 ||
    file.status !== "complete" ||
    file.findings.hasGps ||
    file.findings.hasCameraSerial ||
    file.findings.hasAiPrompt ||
    file.findings.hasC2paCandidate ||
    file.findings.hasAiGeneratorMetadata ||
    file.findings.provenanceSignals.length > 0
  );
}

/**
 * Render a GitHub Actions Job Summary (GITHUB_STEP_SUMMARY) with strictly escaped
 * Markdown cells and explicit non-cryptographic C2PA scope disclaimers.
 */
export function renderStepSummary(ctx: StepSummaryContext): string {
  const { audit, policy, maxFiles, skippedSymlinks, truncatedByMaxFiles, reportPath } = ctx;
  const { totals } = audit;
  const lines: string[] = [];

  lines.push("## Image Metadata Privacy & AI Provenance Audit");
  lines.push("");

  if (audit.failed) {
    lines.push(
      `**Result:** FAIL — ${escapeMarkdownCell(audit.failureReasons.join("; "), 400)}`,
    );
  } else {
    lines.push("**Result:** PASS — No configured privacy or container-integrity gates triggered.");
  }
  lines.push("");

  lines.push("| Metric | Count | Policy Mode |");
  lines.push("| --- | ---: | --- |");
  lines.push(`| Scanned images | ${totals.scannedCount} | Max ${maxFiles} files |`);
  lines.push(
    `| EXIF GPS metadata | ${totals.gpsCount} | ${policy.failOnGps ? "Fail on match" : "Inventory only"} |`,
  );
  lines.push(
    `| Embedded AI prompt/workflow chunks | ${totals.aiPromptCount} | ${policy.failOnAiPrompt ? "Fail on match" : "Inventory only"} |`,
  );
  lines.push(
    `| Camera serial numbers | ${totals.cameraSerialCount} | ${policy.failOnCameraSerial ? "Fail on match" : "Inventory only"} |`,
  );
  lines.push(
    `| Structural C2PA/JUMBF candidates | ${totals.c2paCandidateCount} | Inventory only (non-cryptographic) |`,
  );
  lines.push(
    `| AI generator metadata signals | ${totals.aiGeneratorCount} | Inventory only |`,
  );
  lines.push(
    `| Partial inspections | ${totals.partialCount} | ${policy.failOnPartial ? "Fail on partial" : "Inventory only"} |`,
  );
  lines.push(
    `| File read / parse / size errors | ${totals.errorCount} | Fail on error |`,
  );
  lines.push("");

  if (truncatedByMaxFiles) {
    lines.push(
      `> **Notice:** Scan stopped at the configured \`max-files\` cap (${maxFiles}). Increase \`max-files\` or narrow \`paths\` to inspect remaining images.`,
    );
    lines.push("");
  }

  if (skippedSymlinks > 0) {
    lines.push(
      `> **Security notice:** Safely skipped ${skippedSymlinks} symbolic link(s) without reading target files.`,
    );
    lines.push("");
  }

  if (reportPath) {
    lines.push(`**JSON report written to:** ${escapeMarkdownCell(reportPath)}`);
    lines.push("");
  }

  // Prioritize failing / notable files first, then remaining clean files up to MAX_SUMMARY_ROWS.
  const notable = audit.files.filter((f) => hasAnyNotableSignal(f));
  const clean = audit.files.filter((f) => !hasAnyNotableSignal(f));
  const ordered = [...notable, ...clean];

  if (ordered.length > 0) {
    const displayed = ordered.slice(0, MAX_SUMMARY_ROWS);
    lines.push("### File Inventory");
    lines.push("");
    lines.push(
      "| File | Format | Status | Privacy Flags | Structural Provenance | AI Generator Signals |",
    );
    lines.push("| --- | --- | --- | --- | --- | --- |");

    for (const file of displayed) {
      lines.push(
        `| ${escapeMarkdownCell(file.file)} | ${escapeMarkdownCell(file.format)} | ${formatStatusCell(file)} | ${formatPrivacyFlags(file)} | ${formatProvenanceColumn(file)} | ${formatAiGeneratorColumn(file)} |`,
      );
    }

    if (ordered.length > MAX_SUMMARY_ROWS) {
      lines.push("");
      lines.push(
        `_Showing first ${MAX_SUMMARY_ROWS} of ${ordered.length} inspected files (flagged files prioritized). Enable \`json-output\` for the complete file list._`,
      );
    }
    lines.push("");
  } else {
    lines.push("_No matching JPEG, PNG, WebP, AVIF, or HEIC/HEIF image files found in the configured paths._");
    lines.push("");
  }

  lines.push(
    "> **Scope & Non-Cryptographic C2PA Disclaimer:** This action runs 100% locally inside the GitHub Actions runner with zero image uploads and zero network calls. Raw GPS coordinates, serial values, and prompt text are intentionally omitted from logs and summaries. C2PA detection inspects structural container markers only (JPEG APP11 `jumb`/`jumd`, PNG `caBX`, WebP `C2PA`, ISOBMFF `jumb`/`uuid`/`c2pa`) and performs **no cryptographic C2PA signature or trust-chain verification** — use the official C2PA SDK or `c2patool` when cryptographic validation is required. Hardware cameras (e.g., Leica, Sony, Nikon) also embed C2PA Content Credentials, so C2PA presence is tracked separately from AI-generator signals. No AI probability scoring or invisible-watermark detection (e.g., SynthID) is performed, and an absence of metadata is not proof of origin.",
  );
  lines.push("");
  lines.push("---");
  lines.push(
    "<sub>Local zero-upload audit via `metadata-audit-action` (MIT) · Browser inspector: [remove.dog/tools/metadata-inspector](https://remove.dog/tools/metadata-inspector) · Platform policy reference: [remove.dog/policy-tracker](https://remove.dog/policy-tracker)</sub>",
  );

  return `${lines.join("\n")}\n`;
}
