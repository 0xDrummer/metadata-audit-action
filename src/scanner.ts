import {
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";

export const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".heic",
  ".heif",
]);

export const SKIPPED_DIRECTORY_NAMES = new Set([".git", "node_modules"]);

export interface SafeWorkspacePath {
  absPath: string;
  relPath: string;
}

export interface DiscoveredFile {
  absPath: string;
  relPath: string;
}

export interface DiscoveryResult {
  workspaceRoot: string;
  files: DiscoveredFile[];
  skippedSymlinks: number;
  skippedSymlinkPaths: string[];
  skippedIgnoredDirs: number;
  truncatedByMaxFiles: boolean;
}

function toPosixRelative(relPath: string): string {
  return relPath.split(sep).join("/");
}

function isContainedInWorkspace(
  workspaceRootReal: string,
  candidatePath: string,
): boolean {
  const rel = relative(workspaceRootReal, candidatePath);
  if (rel === "") return true;
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    return false;
  }
  return true;
}

function assertRelativeWorkspaceSyntax(rawPath: string, label: string): string {
  const trimmed = rawPath.trim();
  if (trimmed.length === 0) {
    throw new Error(`Empty path provided for ${label}.`);
  }
  if (trimmed.includes("\0")) {
    throw new Error(`Invalid NUL byte in ${label} path.`);
  }
  if (
    isAbsolute(trimmed) ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("\\") ||
    /^[A-Za-z]:/.test(trimmed)
  ) {
    throw new Error(
      `Path traversal / absolute path rejected for ${label}: "${rawPath}" must be relative to workspace root.`,
    );
  }
  return trimmed;
}

/**
 * Resolve a user-supplied workspace-relative path and enforce strict containment
 * inside the canonicalized workspace root.
 */
export function resolveSafeWorkspacePath(
  workspaceRoot: string,
  rawPath: string,
  options?: { label?: string; forbidGitDir?: boolean; forbidWorkspaceRoot?: boolean },
): SafeWorkspacePath {
  const label = options?.label ?? "paths";
  const cleaned = assertRelativeWorkspaceSyntax(rawPath, label);
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const candidateAbs = resolve(workspaceRootReal, cleaned);

  if (!isContainedInWorkspace(workspaceRootReal, candidateAbs)) {
    throw new Error(
      `Path traversal rejected for ${label}: "${rawPath}" resolves outside workspace root.`,
    );
  }

  const relOs = relative(workspaceRootReal, candidateAbs);
  const relPosix = toPosixRelative(relOs);

  if (options?.forbidWorkspaceRoot && relPosix === "") {
    throw new Error(
      `Invalid ${label}: "${rawPath}" must point to a file inside the workspace, not the workspace root directory.`,
    );
  }

  if (
    options?.forbidGitDir &&
    (relPosix === ".git" || relPosix.startsWith(".git/"))
  ) {
    throw new Error(
      `Refusing to access .git directory for ${label}: "${rawPath}".`,
    );
  }

  return {
    absPath: candidateAbs,
    relPath: relPosix,
  };
}

function tryLstat(path: string) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

/**
 * Inspect each existing ancestor segment strictly above `candidateAbs` to ensure
 * no symlink (including dangling symlinks) in the ancestor chain escapes the workspace root.
 */
function assertNoEscapingAncestorSymlinks(
  workspaceRootReal: string,
  relPosix: string,
  label: string,
  forbidAnySymlink: boolean,
): void {
  if (relPosix === "") return;
  const segments = relPosix.split("/").filter((s) => s.length > 0);
  let cursor = workspaceRootReal;
  // Walk all ancestor directories (all segments except final target)
  for (let i = 0; i < segments.length - 1; i++) {
    cursor = join(cursor, segments[i]);
    const stat = tryLstat(cursor);
    if (!stat) {
      break;
    }
    if (stat.isSymbolicLink()) {
      if (forbidAnySymlink) {
        throw new Error(
          `Refusing to traverse symbolic link in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`,
        );
      }
      let targetReal: string;
      try {
        targetReal = realpathSync(cursor);
      } catch {
        throw new Error(
          `Refusing to traverse dangling symbolic link in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`,
        );
      }
      if (!isContainedInWorkspace(workspaceRootReal, targetReal)) {
        throw new Error(
          `Path traversal via symbolic link rejected in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}" points outside workspace root.`,
        );
      }
      throw new Error(
        `Refusing to traverse symbolic link directory in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`,
      );
    }
    if (!stat.isDirectory()) {
      throw new Error(
        `Invalid ${label} parent segment (not a directory): "${toPosixRelative(relative(workspaceRootReal, cursor))}".`,
      );
    }
  }
}

/**
 * Safely discover supported image files within workspace-relative paths.
 * Rejects path traversal outside `workspaceRoot`, skips symbolic links, `.git`, and `node_modules`,
 * deduplicates overlapping targets, and enforces `maxFiles` deterministically.
 */
export function discoverImageFiles(
  workspaceRoot: string,
  configuredPaths: string[],
  maxFiles: number,
): DiscoveryResult {
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const files: DiscoveredFile[] = [];
  const seenFiles = new Set<string>();
  const skippedSymlinkPaths: string[] = [];
  let skippedSymlinks = 0;
  let skippedIgnoredDirs = 0;
  let truncatedByMaxFiles = false;

  const recordFile = (absPath: string, relPath: string): boolean => {
    if (seenFiles.has(relPath)) return true;
    if (files.length >= maxFiles) {
      truncatedByMaxFiles = true;
      return false;
    }
    seenFiles.add(relPath);
    files.push({ absPath, relPath });
    return true;
  };

  const walkDirectory = (dirAbs: string, dirRelPosix: string): void => {
    const entries = readdirSync(dirAbs, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );

    for (const entry of entries) {
      const childAbs = join(dirAbs, entry.name);
      const childRel = dirRelPosix ? `${dirRelPosix}/${entry.name}` : entry.name;

      if (entry.isSymbolicLink()) {
        skippedSymlinks++;
        if (skippedSymlinkPaths.length < 50) {
          skippedSymlinkPaths.push(childRel);
        }
        continue;
      }

      if (entry.isDirectory()) {
        if (SKIPPED_DIRECTORY_NAMES.has(entry.name)) {
          skippedIgnoredDirs++;
          continue;
        }
        walkDirectory(childAbs, childRel);
        if (truncatedByMaxFiles) return;
        continue;
      }

      if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (!SUPPORTED_IMAGE_EXTENSIONS.has(ext)) {
          continue;
        }
        if (!recordFile(childAbs, childRel)) {
          return;
        }
      }
    }
  };

  for (const rawPath of configuredPaths) {
    const resolved = resolveSafeWorkspacePath(workspaceRootReal, rawPath, {
      label: "paths",
    });

    assertNoEscapingAncestorSymlinks(
      workspaceRootReal,
      resolved.relPath,
      "paths",
      false,
    );

    let stat;
    try {
      stat = lstatSync(resolved.absPath);
    } catch {
      throw new Error(`Configured path does not exist: "${rawPath}".`);
    }

    if (stat.isSymbolicLink()) {
      skippedSymlinks++;
      if (skippedSymlinkPaths.length < 50) {
        skippedSymlinkPaths.push(resolved.relPath || rawPath);
      }
      continue;
    }

    if (stat.isDirectory()) {
      const segments = resolved.relPath ? resolved.relPath.split("/") : [];
      if (segments.some((seg) => SKIPPED_DIRECTORY_NAMES.has(seg))) {
        skippedIgnoredDirs++;
        continue;
      }
      walkDirectory(resolved.absPath, resolved.relPath);
      if (truncatedByMaxFiles) break;
    } else if (stat.isFile()) {
      const segments = resolved.relPath ? resolved.relPath.split("/") : [];
      if (segments.slice(0, -1).some((seg) => SKIPPED_DIRECTORY_NAMES.has(seg))) {
        skippedIgnoredDirs++;
        continue;
      }
      if (!recordFile(resolved.absPath, resolved.relPath)) {
        break;
      }
    }
  }

  files.sort((a, b) =>
    a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0,
  );

  return {
    workspaceRoot: workspaceRootReal,
    files,
    skippedSymlinks,
    skippedSymlinkPaths,
    skippedIgnoredDirs,
    truncatedByMaxFiles,
  };
}

export interface WriteSafeWorkspaceJsonOptions {
  /** Workspace-relative POSIX paths of scanned input files that json-output must never overwrite. */
  protectedRelPaths?: ReadonlySet<string>;
}

/**
 * Safely create a new JSON report at a workspace-relative `.json` destination using atomic
 * exclusive creation (`flag: "wx"` / `O_CREAT | O_EXCL`). Rejects path traversal, `.git` targets,
 * symbolic links along the parent chain or target, image/non-`.json` paths, collisions with scanned
 * input files, and any pre-existing file at the target path (never overwrites existing files).
 */
export function writeSafeWorkspaceJson(
  workspaceRoot: string,
  rawOutputPath: string,
  payload: unknown,
  options?: WriteSafeWorkspaceJsonOptions,
): string {
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const resolved = resolveSafeWorkspacePath(workspaceRootReal, rawOutputPath, {
    label: "json-output",
    forbidGitDir: true,
    forbidWorkspaceRoot: true,
  });

  const ext = extname(resolved.relPath).toLowerCase();
  if (SUPPORTED_IMAGE_EXTENSIONS.has(ext) || ext !== ".json") {
    throw new Error(
      `Invalid json-output path: "${resolved.relPath}" must end with ".json" and cannot target an image or non-JSON file.`,
    );
  }

  if (options?.protectedRelPaths) {
    const lowerTarget = resolved.relPath.toLowerCase();
    for (const protectedPath of options.protectedRelPaths) {
      if (
        protectedPath === resolved.relPath ||
        protectedPath.toLowerCase() === lowerTarget
      ) {
        throw new Error(
          `Refusing to overwrite scanned input file with json-output: "${resolved.relPath}".`,
        );
      }
    }
  }

  assertNoEscapingAncestorSymlinks(
    workspaceRootReal,
    resolved.relPath,
    "json-output",
    true,
  );

  const targetStat = tryLstat(resolved.absPath);
  if (targetStat) {
    if (targetStat.isSymbolicLink()) {
      throw new Error(
        `Refusing to write json-output to symbolic link: "${resolved.relPath}".`,
      );
    }
    if (targetStat.isDirectory()) {
      throw new Error(
        `Invalid json-output path (points to a directory): "${resolved.relPath}".`,
      );
    }
    throw new Error(
      `Refusing to overwrite existing file at json-output: "${resolved.relPath}" (exclusive create requires a fresh non-existent .json path).`,
    );
  }

  const parentDir = dirname(resolved.absPath);
  mkdirSync(parentDir, { recursive: true });

  // Double-check parent canonical path after directory creation.
  const parentReal = realpathSync(parentDir);
  if (!isContainedInWorkspace(workspaceRootReal, parentReal)) {
    throw new Error(
      `Path traversal rejected for json-output parent directory: "${resolved.relPath}".`,
    );
  }

  try {
    writeFileSync(
      resolved.absPath,
      `${JSON.stringify(payload, null, 2)}\n`,
      { encoding: "utf8", flag: "wx" },
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "EEXIST"
    ) {
      throw new Error(
        `Refusing to overwrite existing file at json-output: "${resolved.relPath}" (EEXIST; exclusive create requires a fresh non-existent .json path).`,
      );
    }
    throw error;
  }
  return resolved.relPath;
}
