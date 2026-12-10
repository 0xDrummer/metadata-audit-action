# metadata-audit-action

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Runtime: GitHub Actions Node 24](https://img.shields.io/badge/GitHub%20Actions-Node%2024-2088FF.svg)](./action.yml)
[![Privacy: 100% Local | Zero Uploads](https://img.shields.io/badge/Privacy-Zero%20Uploads%20%7C%20Zero%20Network-brightgreen.svg)](#security--privacy-model)

Zero-upload, local **CI/CD Privacy & AI Provenance Audit** GitHub Action (`runs.using: "node24"`) for scanning repository and pull-request image files (`JPEG`, `PNG`, `WebP`, `AVIF`, `HEIC`/`HEIF`) directly inside GitHub Actions runners — with **zero image uploads**, **zero network calls** from the action bundle, and **zero telemetry**.

---

## What It Audits

1. **Accidental Privacy & IP Leaks**
   - **EXIF GPS Coordinates** (`GPSLatitude`, `GPSLongitude`, `GPSAltitude`, etc.) — fails the workflow by default (`fail-on-gps: true`).
   - **Camera Hardware Serial Numbers** (`BodySerialNumber`, `LensSerialNumber`) — opt-in gate (`fail-on-camera-serial: true`).
   - **Embedded AI Prompt / Workflow Graphs** (ComfyUI PNG `prompt` / `workflow` JSON, AUTOMATIC1111 / SD WebUI PNG `parameters`, and ASCII/UTF-16 EXIF `UserComment` generation parameters) — opt-in gate (`fail-on-ai-prompt: true`) to prevent accidental leaks of internal prompts, checkpoint paths, or custom node graphs.

2. **Structural AI Provenance & C2PA Inventory**
   - Inventories embedded **C2PA / JUMBF** container structures across all five container families:
     - **JPEG**: Bounded `APP11` (`CI="JP"`, `TBox="jumb"`) grouped by `En`, inspecting sequence-1 `jumd` UUIDs within declared `LBox`/`XLBox` bounds (distinguishing labeled `c2pa` manifest stores from unlabeled `c2pa` UUIDs, standalone `c2ma`/`c2um` manifests, non-C2PA JUMBF, and generic `APP11`), plus structured `APP13 8BIM 0x0404` IPTC-IIM Record 2.
     - **PNG**: `caBX` chunks, `eXIf`, `tIME`, and bounded `fflate` inflation of `tEXt`/`iTXt`/`zTXt` (including `XML:com.adobe.xmp`).
     - **WebP**: Native `C2PA`, `EXIF`, and `XMP ` RIFF chunks.
     - **AVIF & HEIC / HEIF (ISO-BMFF)**: `meta`/`iinf`/`iloc` EXIF & XMP items (file- and `idat`-backed) plus `jumb`, `uuid` (`d8fec3d6...`), and `c2pa` boxes/items.
   - Tracks **IPTC `DigitalSourceType`** and **XMP `C2PAReference`** text references separately.
   - Keeps **hardware-camera C2PA provenance** (e.g., Leica, Sony, Nikon) strictly separate from **AI-generator metadata signals** (`hasAiGeneratorMetadata`).

> **Important:** Structural C2PA detection is **non-cryptographic** — this action **does not verify C2PA signatures or trust chains**. Use the official Content Authenticity Initiative CLI [`c2patool`](https://github.com/contentauth/c2patool) when cryptographic signature validation is required.

---

## Quickstart

### 1. Default PR Privacy Guard (Blocks Committed GPS Coordinates)

```yaml
name: Image Metadata Audit

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  metadata-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Audit committed images for GPS leaks and structural provenance
        uses: 0xDrummer/metadata-audit-action@v0.1.0
        with:
          paths: public, docs/assets
          fail-on-gps: true
```

### 2. Strict Privacy Gate + Optional JSON Report Artifact

```yaml
name: Strict Image Privacy & Provenance Audit

on:
  pull_request:

permissions:
  contents: read

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Scan repository images
        id: audit
        uses: 0xDrummer/metadata-audit-action@v0.1.0
        with:
          paths: |
            public/images
            static/uploads
          max-files: "500"
          max-file-bytes: "31457280"
          fail-on-gps: "true"
          fail-on-ai-prompt: "true"
          fail-on-camera-serial: "true"
          fail-on-partial: "true"
          write-summary: "true"
          json-output: "reports/metadata-audit.json"

      # Optional separate step: actions/upload-artifact uploads the JSON report to GitHub Artifacts.
      - name: Upload structured audit report
        if: always() && steps.audit.outputs.report-path != ''
        uses: actions/upload-artifact@v7
        with:
          name: metadata-audit-report
          path: ${{ steps.audit.outputs.report-path }}
```

> **Runtime & Pinning Notes:** This action declares `runs.using: "node24"`, matching GitHub-hosted runners and self-hosted Actions Runners `v2.327.1+`. Once `v0.1.0` is published, prefer pinning to a full commit SHA in security-sensitive workflows.

---

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `paths` | `.` | Comma- or newline-separated workspace-relative directories or image files to scan. Rejects absolute paths and `..` traversal outside `GITHUB_WORKSPACE`; safely skips symlinks, `.git`, and `node_modules`. |
| `max-files` | `500` | Maximum number of image files scanned per run (`1`–`100000`). Files beyond this cap are not inspected; a warning and summary notice are emitted when capped. |
| `max-file-bytes` | `31457280` | Maximum byte size per inspected image (`30 MiB`). Checked via `lstat` before reading into memory; oversized files fail with terminal `status: "error"` without reading file bytes. |
| `fail-on-gps` | `true` | Fail the workflow if any scanned image contains EXIF GPS metadata. |
| `fail-on-ai-prompt` | `false` | Fail the workflow if any scanned image contains embedded ComfyUI (`prompt`/`workflow`) or AUTOMATIC1111 (`parameters` / EXIF `UserComment`) generation parameters. |
| `fail-on-camera-serial` | `false` | Fail the workflow if any scanned image contains EXIF `BodySerialNumber` or `LensSerialNumber`. |
| `fail-on-partial` | `false` | Fail the workflow if any scanned image returns `status: "partial"` (e.g., unparsed ancillary segment/box, incomplete metadata structure, truncated value, or unrecognized explicit file). Defaults to `false`, so partial files pass unless this gate is enabled. |
| `write-summary` | `true` | Append a Markdown summary and structural provenance table to `GITHUB_STEP_SUMMARY`. |
| `json-output` | `""` | Optional fresh workspace-relative `.json` path for writing a structured JSON report via atomic exclusive creation (`flag: "wx"` / `O_CREAT \| O_EXCL`). Must end with `.json`, must not already exist (never overwrites any existing file, including prior reports), and rejects path traversal, `.git` targets, symlinks, and scanned input collisions. Raw EXIF/GPS/serial/prompt values are omitted. |

## Outputs

| Output | Description |
| --- | --- |
| `scanned-count` | Total number of image files inspected. |
| `gps-count` | Number of images containing EXIF GPS metadata. |
| `ai-prompt-count` | Number of images containing embedded ComfyUI/AUTOMATIC1111 prompt, workflow, or generation parameters. |
| `camera-serial-count` | Number of images containing EXIF `BodySerialNumber` or `LensSerialNumber`. |
| `c2pa-candidate-count` | Number of images with structural C2PA/JUMBF container markers (non-cryptographic). |
| `partial-count` | Number of images returning `status: "partial"`. |
| `failed` | `"true"` if any configured gate or terminal read/parse/size error triggered, otherwise `"false"`. |
| `report-path` | Workspace-relative path of the written JSON report when `json-output` is set, otherwise `""`. |

---

## Capabilities & Explicit Limitations

| Capability | Status | Scope & Notes |
| --- | :---: | --- |
| **JPEG, PNG, WebP, AVIF, HEIC/HEIF** | Supported | 100% local binary container parser; zero network requests in `dist/index.js`. |
| **EXIF GPS & Camera Serial Detection** | Supported | Bounded TIFF/IFD parser with cyclic-offset, bounds, and zero-denominator guards. |
| **ComfyUI / AUTOMATIC1111 Prompt Detection** | Supported | Detects PNG `prompt`, `workflow`, `parameters` (incl. bounded `zTXt`/`iTXt` inflation up to 1 MiB) and ASCII/UTF-16 EXIF `UserComment`. |
| **Structural C2PA / JUMBF Inventory** | Supported (Structural Only) | Inspects JPEG `APP11` `jumb`/`jumd` (within declared `LBox`/`XLBox` bounds, without cross-packet payload reassembly), PNG `caBX`, WebP `C2PA`, and ISO-BMFF `jumb`/`uuid`/`c2pa`. |
| **Cryptographic C2PA Signature / Trust-Chain Verification** | **Not Performed** | Never validates COSE signatures, X.509 certificates, or trust lists. Use [`c2patool`](https://github.com/contentauth/c2patool) for cryptographic verification. |
| **Hardware-Camera vs. AI Provenance Separation** | Supported | A structural C2PA marker alone never sets `hasAiGeneratorMetadata: true` because hardware cameras (Leica, Sony, Nikon, etc.) embed C2PA too. |
| **AI Probability Scoring / Invisible Watermarks** | **Not Performed** | No pixel-level AI detectors, no invisible watermark decoding (e.g., SynthID), and no alpha-channel steganography inspection. |
| **Image Modification / Metadata Stripping** | **Not Performed** | Repository image files are never modified; inspection is read-only. |
| **Optional Workspace JSON Report (`json-output`)** | Optional Exclusive Create | When `json-output` is configured, atomically creates one new `.json` report inside `GITHUB_WORKSPACE` using exclusive creation (`flag: "wx"` / `O_CREAT \| O_EXCL`, creating missing parent directories). Always pass a fresh non-existent `.json` path; any pre-existing file (including prior reports, images, or non-JSON files) is refused with zero bytes modified. |
| **Absence of Metadata as Proof of Origin** | **Not Valid** | `fieldCount: 0` only means no supported metadata fields were found in the parsed container; it never proves camera origin. |

### Terminal Errors vs. Partial Inspections & Coverage Boundaries

- **Terminal errors (`status: "error"` — always fail):** Unreadable files (e.g., `EACCES`), files exceeding `max-file-bytes`, and fatal container parse errors (such as truncated JPEG without EOI, invalid PNG CRC, cyclic EXIF IFDs, or out-of-bounds ISOBMFF boxes) are recorded per-file with `status: "error"` without aborting sibling files, emit both `GITHUB_STEP_SUMMARY` and `json-output` (when configured), and fail the workflow regardless of policy flags.
- **Partial inspections (`status: "partial"` — pass by default unless `fail-on-partial: true`):** Non-fatal container anomalies — such as unparsed ancillary JPEG/PNG/WebP/ISOBMFF chunks, truncated/incomplete JUMBF `jumd` descriptions, truncated text values, PNG inflate-limit halts, zero-denominator EXIF rationals, or unrecognized explicit files — return `status: "partial"`. Set `fail-on-partial: "true"` in strict CI gates so partial inspections cannot pass silently.
- **Uninspected files:** Images beyond `max-files`, images inside `.git` or `node_modules`, and symbolic links are skipped rather than parsed; files exceeding `max-file-bytes` are not read into memory and instead fail with `status: "error"`. Review warnings and Step Summary notices when auditing large repositories.

---

## Security & Privacy Model

- **Zero Network & Zero Subprocess Execution in Action Runtime:** The bundled `dist/index.js` imports only `node:fs`, `node:path`, and `node:url`. Both `scripts/build.mjs` and the automated test suite reject `fetch`, `http`, `https`, `net`, `tls`, `dns`, `child_process`, `worker_threads`, `createRequire`, `eval`, and `new Function`. *(Separate build-time `npm ci` downloads pinned packages from `https://registry.npmjs.org/`, and optional downstream workflow steps such as `actions/upload-artifact@v7` perform their own runner/GitHub network calls.)*
- **Workspace Containment, Symlink Safety & Atomic No-Overwrite (`flag: "wx"`):** Both `paths` and `json-output` enforce canonical containment inside `GITHUB_WORKSPACE`, reject absolute paths, `..` traversal, symlinked ancestors, and dangling symlinks, and safely skip file/directory symlinks, `.git`, and `node_modules`. `json-output` requires a `.json` filename, rejects collisions with scanned input paths, and writes using kernel-level atomic exclusive creation (`flag: "wx"` / `O_CREAT | O_EXCL`) so **no pre-existing file** — image, `package.json`, non-JSON file, or prior report — can ever be overwritten.
- **No Secondary Metadata Leaks in CI Logs:** Step Summaries, workflow annotations, and JSON reports record detected tag names and structural signal classifications (e.g., `GPSLatitude`, `BodySerialNumber`, `PNG:prompt`) without printing raw GPS coordinates, camera serial values, or prompt contents. Note that filenames and selected structural provenance strings (such as IPTC `DigitalSourceType`) are intentionally included for triage.
- **Markdown, HTML & Workflow Command Injection Defense:** Every untrusted filename, XMP string, and diagnostic note written to `GITHUB_STEP_SUMMARY` or runner annotations is escaped to prevent HTML/Markdown table breakouts and workflow command injection.
- **Deterministic Reproducible Bundle:** `package-lock.json` pins exact dependency versions (`fflate@0.8.3`, `esbuild@0.28.2`, `typescript@7.0.2`, `@types/node@24.19.5`). Running `npm ci && npm run build` reproduces `dist/index.js` bit-for-bit.

---

## Local Development & Verification

Requires Node.js `>= 24.0.0`:

```bash
npm ci
npm run typecheck
npm run build
npm test
```

## Related Resources

- **Interactive Zero-Upload Browser Inspector:** [remove.dog/tools/metadata-inspector](https://remove.dog/tools/metadata-inspector)
- **Platform AI Metadata & Provenance Policy Tracker:** [remove.dog/policy-tracker](https://remove.dog/policy-tracker)
- **Cryptographic C2PA Verification CLI:** [contentauth/c2patool](https://github.com/contentauth/c2patool)

## License

[MIT](./LICENSE) © 2026 Vitamin Creative Lab Limited
