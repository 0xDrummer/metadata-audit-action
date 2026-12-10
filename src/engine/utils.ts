import { Unzlib } from "fflate";
import type { BinaryInput } from "./types";

const utf8Decoder = new TextDecoder("utf-8");

export function decodeText(bytes: Uint8Array): string {
  return utf8Decoder.decode(bytes);
}

export function decodeLatin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

/** Normalize ArrayBuffer, Uint8Array, Node Buffer, or any ArrayBufferView to a Uint8Array without copying. */
export function toUint8Array(input: BinaryInput): Uint8Array {
  if (input instanceof Uint8Array) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new TypeError(
    "Expected a Uint8Array, Buffer, ArrayBuffer, or ArrayBufferView.",
  );
}

/** Standard IEEE 802.3 CRC32 used to verify PNG chunk integrity. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Bound both compressed input length and aggregate decompressed output in 256-byte bursts
 * so malformed or adversarial PNG zTXt/iTXt decompression bombs halt deterministically.
 */
export function inflateText(
  data: Uint8Array,
  maxBytes = 1024 * 1024,
): Uint8Array {
  if (data.length > maxBytes) {
    throw new Error("Compressed text input limit exceeded");
  }
  if (data.length === 0) {
    throw new Error("Empty compressed text");
  }
  const chunks: Uint8Array[] = [];
  let totalSize = 0;
  const stream = new Unzlib((chunk) => {
    totalSize += chunk.length;
    if (totalSize > maxBytes) {
      throw new Error("Expanded text limit exceeded");
    }
    chunks.push(chunk);
  });
  for (let offset = 0; offset < data.length; offset += 256) {
    const end = Math.min(offset + 256, data.length);
    stream.push(data.subarray(offset, end), end >= data.length);
  }
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  return output;
}

export function checkBounds(
  totalLength: number,
  offset: number,
  size: number,
  message = "Truncated metadata structure",
): void {
  if (
    !Number.isSafeInteger(offset) ||
    !Number.isSafeInteger(size) ||
    offset < 0 ||
    size < 0 ||
    offset + size > totalLength
  ) {
    throw new Error(message);
  }
}
