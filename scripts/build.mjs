#!/usr/bin/env node
/**
 * Deterministic, reproducible Node 24 ESM bundle builder for metadata-audit-action.
 *
 * Enforces exact pinned esbuild and fflate versions from package.json, uses a canonical
 * virtual namespace for fflate/esm/browser.js (avoiding worker_threads/eval/createRequire),
 * and strictly allowlists only node:fs, node:path, and node:url built-ins so zero network
 * or child-process modules can ever enter dist/index.js.
 */
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const actionRoot = resolve(__dirname, "..");
const distDir = resolve(actionRoot, "dist");
const outFile = resolve(distDir, "index.js");
const pkg = JSON.parse(readFileSync(resolve(actionRoot, "package.json"), "utf8"));
const PINNED_ESBUILD = pkg.devDependencies.esbuild;
const PINNED_FFLATE = pkg.dependencies.fflate;

const ALLOWED_NODE_BUILTINS = new Set(["node:fs", "node:path", "node:url"]);

function readPkgVersion(pkgJsonPath) {
  if (!existsSync(pkgJsonPath)) return null;
  return JSON.parse(readFileSync(pkgJsonPath, "utf8")).version ?? null;
}

function loadPinnedEsbuild() {
  const requireHere = createRequire(import.meta.url);
  const dir = resolve(actionRoot, "node_modules", "esbuild");
  const foundVersion = readPkgVersion(resolve(dir, "package.json"));
  if (foundVersion === PINNED_ESBUILD) {
    return requireHere(dir);
  }
  throw new Error(
    `Pinned esbuild@${PINNED_ESBUILD} not found in local node_modules (found ${foundVersion ?? "none"}). Run \`npm ci\` inside metadata-audit-action.`,
  );
}

function resolvePinnedFflateBrowser() {
  const dir = resolve(actionRoot, "node_modules", "fflate");
  const foundVersion = readPkgVersion(resolve(dir, "package.json"));
  const browserEntry = resolve(dir, "esm", "browser.js");
  if (foundVersion === PINNED_FFLATE && existsSync(browserEntry)) {
    return browserEntry;
  }
  throw new Error(
    `Pinned fflate@${PINNED_FFLATE} not found in local node_modules (found ${foundVersion ?? "none"}). Run \`npm ci\` inside metadata-audit-action.`,
  );
}

function createCanonicalSecurityPlugin() {
  const fflateBrowserPath = resolvePinnedFflateBrowser();

  return {
    name: "metadata-audit-action-canonical-security",
    setup(build) {
      // Canonical virtual namespace guarantees byte-identical comments across any checkout path
      // and avoids fflate's Node worker_threads/createRequire/eval wrapper.
      build.onResolve({ filter: /^fflate$/ }, () => ({
        path: "fflate/esm/browser.js",
        namespace: "fflate-pkg",
      }));

      build.onLoad({ filter: /.*/, namespace: "fflate-pkg" }, () => ({
        contents: readFileSync(fflateBrowserPath, "utf8"),
        loader: "js",
      }));

      // Enforce strict zero-network, zero-subprocess Node built-in allowlist.
      build.onResolve({ filter: /^node:/ }, (args) => {
        if (ALLOWED_NODE_BUILTINS.has(args.path)) {
          return { path: args.path, external: true };
        }
        return {
          errors: [
            {
              text: `Disallowed Node.js built-in import "${args.path}". Only ${Array.from(ALLOWED_NODE_BUILTINS).join(", ")} are permitted.`,
            },
          ],
        };
      });

      // Block unprefixed bare Node network/process imports too.
      build.onResolve(
        {
          filter:
            /^(http|https|http2|net|tls|dns|dgram|child_process|worker_threads|cluster|vm|module|os|crypto|fs|path|url)$/,
        },
        (args) => ({
          errors: [
            {
              text: `Bare built-in import "${args.path}" is disallowed. Use explicit allowlisted "node:*" specifiers only.`,
            },
          ],
        }),
      );
    },
  };
}

async function main() {
  const esbuild = loadPinnedEsbuild();
  rmSync(distDir, { recursive: true, force: true });
  mkdirSync(distDir, { recursive: true });

  await esbuild.build({
    absWorkingDir: actionRoot,
    entryPoints: ["src/index.ts"],
    outfile: outFile,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    minify: false,
    legalComments: "inline",
    treeShaking: true,
    banner: {
      js: "// metadata-audit-action v0.1.0 — Deterministic Node 24 ESM bundle (MIT License; zero network dependencies)",
    },
    plugins: [createCanonicalSecurityPlugin()],
  });

  console.log(`Built reproducible GitHub Action bundle: ${outFile}`);
}

await main();
