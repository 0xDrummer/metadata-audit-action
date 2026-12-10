import { appendFileSync } from "node:fs";

export interface AnnotationOptions {
  file?: string;
  title?: string;
}

/**
 * Resolve a GitHub Actions input from environment variables following the runner convention:
 * `INPUT_<NAME>` where spaces become underscores and ASCII letters are uppercased.
 */
export function readInput(
  name: string,
  env: NodeJS.ProcessEnv,
  fallback = "",
): string {
  const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  const raw = env[key];
  if (raw === undefined) {
    return fallback;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function parseBooleanInput(
  name: string,
  raw: string,
  defaultValue: boolean,
): boolean {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "") return defaultValue;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  throw new Error(
    `Invalid boolean input "${name}": expected "true" or "false", got "${raw}".`,
  );
}

export function parsePositiveIntInput(
  name: string,
  raw: string,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const trimmed = raw.trim();
  if (trimmed === "") return defaultValue;
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Invalid integer input "${name}": expected a positive base-10 integer, got "${raw}".`,
    );
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(
      `Input "${name}" out of range: expected integer between ${min} and ${max}, got ${trimmed}.`,
    );
  }
  return value;
}

export function parsePathListInput(raw: string): string[] {
  const items = raw
    .split(/[,\r\n]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return items.length > 0 ? items : ["."];
}

export function escapeCommandData(value: string): string {
  return value
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A");
}

export function escapeCommandProperty(value: string): string {
  return escapeCommandData(value)
    .replace(/:/g, "%3A")
    .replace(/,/g, "%2C");
}

export function formatAnnotation(
  level: "error" | "warning" | "notice",
  message: string,
  options?: AnnotationOptions,
): string {
  const props: string[] = [];
  if (options?.file) {
    props.push(`file=${escapeCommandProperty(options.file)}`);
  }
  if (options?.title) {
    props.push(`title=${escapeCommandProperty(options.title)}`);
  }
  const propSegment = props.length > 0 ? ` ${props.join(",")}` : "";
  return `::${level}${propSegment}::${escapeCommandData(message)}`;
}

function chooseSafeDelimiter(value: string): string {
  let index = 1;
  while (true) {
    const candidate = `EOF_METADATA_AUDIT_${index}`;
    if (!value.includes(candidate)) {
      return candidate;
    }
    index++;
  }
}

/**
 * Append action outputs to GITHUB_OUTPUT using the official heredoc protocol.
 * No-ops cleanly when GITHUB_OUTPUT is unset (e.g., local dry runs).
 */
export function writeOutputs(
  outputs: Record<string, string>,
  env: NodeJS.ProcessEnv,
): void {
  const outputPath = env.GITHUB_OUTPUT?.trim();
  if (!outputPath) return;

  const lines: string[] = [];
  for (const [name, rawValue] of Object.entries(outputs)) {
    if (!/^[A-Za-z0-9_-]+$/.test(name)) {
      throw new Error(`Invalid GitHub Action output name: "${name}".`);
    }
    const value = String(rawValue);
    const delimiter = chooseSafeDelimiter(value);
    lines.push(`${name}<<${delimiter}\n${value}\n${delimiter}\n`);
  }

  appendFileSync(outputPath, lines.join(""), "utf8");
}

/**
 * Append Markdown summary text to GITHUB_STEP_SUMMARY when configured by the runner.
 */
export function writeStepSummary(
  markdown: string,
  env: NodeJS.ProcessEnv,
): void {
  const summaryPath = env.GITHUB_STEP_SUMMARY?.trim();
  if (!summaryPath) return;
  const content = markdown.endsWith("\n") ? markdown : `${markdown}\n`;
  appendFileSync(summaryPath, content, "utf8");
}
