// metadata-audit-action v0.1.0 — Deterministic Node 24 ESM bundle (MIT License; zero network dependencies)

// src/index.ts
import { realpathSync as realpathSync2 } from "node:fs";
import { resolve as resolve2 } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// src/audit.ts
import { lstatSync, readFileSync } from "node:fs";

// fflate-pkg:fflate/esm/browser.js
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i2 = 0; i2 < 31; ++i2) {
    b[i2] = start += 1 << eb[i2 - 1];
  }
  var r = new i32(b[30]);
  for (var i2 = 1; i2 < 30; ++i2) {
    for (var j = b[i2]; j < b[i2 + 1]; ++j) {
      r[j] = j - b[i2] << 5 | i2;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i2 = 0;
  var l = new u16(mb);
  for (; i2 < s; ++i2) {
    if (cd[i2])
      ++l[cd[i2] - 1];
  }
  var le = new u16(mb);
  for (i2 = 1; i2 < mb; ++i2) {
    le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        var sv = i2 << 4 | cd[i2];
        var r_1 = mb - cd[i2];
        var v = le[cd[i2] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i2 = 1; i2 < a.length; ++i2) {
    if (a[i2] > m)
      m = a[i2];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  // determined by compression function
  "no callback",
  "invalid UTF-8 data",
  "extra field too long",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data"
  // determined by unknown compression method
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0;
  if (!sl || st.f && !st.l)
    return buf || new u8(0);
  var noBuf = !buf;
  var resize = noBuf || st.i != 2;
  var noSt = st.i;
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  var tbts = sl * 8;
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, t), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i2 = 0; i2 < hcLen; ++i2) {
          clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i2 = 0; i2 < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i2++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i2++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i2 = sym - 257, b = fleb[i2];
          add = bits(dat, pos, (1 << b) - 1) + fl[i2];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final);
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /* @__PURE__ */ new u8(0);
var zls = function(d, dict) {
  if ((d[0] & 15) != 8 || d[0] >> 4 > 7 || (d[0] << 8 | d[1]) % 31)
    err(6, "invalid zlib data");
  if ((d[1] >> 5 & 1) == +!dict)
    err(6, "invalid zlib data: " + (d[1] & 32 ? "need" : "unexpected") + " dictionary");
  return (d[1] >> 3 & 4) + 2;
};
var Inflate = /* @__PURE__ */ (function() {
  function Inflate2(opts, cb) {
    if (typeof opts == "function")
      cb = opts, opts = {};
    this.ondata = cb;
    var dict = opts && opts.dictionary && opts.dictionary.subarray(-32768);
    this.s = { i: 0, b: dict ? dict.length : 0 };
    this.o = new u8(32768);
    this.p = new u8(0);
    if (dict)
      this.o.set(dict);
  }
  Inflate2.prototype.e = function(c) {
    if (!this.ondata)
      err(5);
    if (this.d)
      err(4);
    if (!this.p.length)
      this.p = c;
    else if (c.length) {
      var n = new u8(this.p.length + c.length);
      n.set(this.p), n.set(c, this.p.length), this.p = n;
    }
  };
  Inflate2.prototype.c = function(final) {
    this.s.i = +(this.d = final || false);
    var bts = this.s.b;
    var dt = inflt(this.p, this.s, this.o);
    this.ondata(slc(dt, bts, this.s.b), this.d);
    this.o = slc(dt, this.s.b - 32768), this.s.b = this.o.length;
    this.p = slc(this.p, this.s.p / 8 | 0), this.s.p &= 7;
  };
  Inflate2.prototype.push = function(chunk, final) {
    this.e(chunk), this.c(final);
  };
  return Inflate2;
})();
var Unzlib = /* @__PURE__ */ (function() {
  function Unzlib2(opts, cb) {
    Inflate.call(this, opts, cb);
    this.v = opts && opts.dictionary ? 2 : 1;
  }
  Unzlib2.prototype.push = function(chunk, final) {
    Inflate.prototype.e.call(this, chunk);
    if (this.v) {
      if (this.p.length < 6 && !final)
        return;
      this.p = this.p.subarray(zls(this.p, this.v - 1)), this.v = 0;
    }
    if (final) {
      if (this.p.length < 4)
        err(6, "invalid zlib data");
      this.p = this.p.subarray(0, -4);
    }
    Inflate.prototype.c.call(this, final);
  };
  return Unzlib2;
})();
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}

// src/engine/utils.ts
var utf8Decoder = new TextDecoder("utf-8");
function decodeText(bytes) {
  return utf8Decoder.decode(bytes);
}
function toHex(bytes) {
  let out = "";
  for (let i2 = 0; i2 < bytes.length; i2++) {
    out += bytes[i2].toString(16).padStart(2, "0");
  }
  return out;
}
function toUint8Array(input) {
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
    "Expected a Uint8Array, Buffer, ArrayBuffer, or ArrayBufferView."
  );
}
function crc32(bytes) {
  let crc = 4294967295;
  for (let i2 = 0; i2 < bytes.length; i2++) {
    crc ^= bytes[i2];
    for (let bit = 0; bit < 8; bit++) {
      crc = crc >>> 1 ^ 3988292384 & -(crc & 1);
    }
  }
  return (crc ^ 4294967295) >>> 0;
}
function inflateText(data, maxBytes = 1024 * 1024) {
  if (data.length > maxBytes) {
    throw new Error("Compressed text input limit exceeded");
  }
  if (data.length === 0) {
    throw new Error("Empty compressed text");
  }
  const chunks = [];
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
function checkBounds(totalLength, offset, size, message = "Truncated metadata structure") {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(size) || offset < 0 || size < 0 || offset + size > totalLength) {
    throw new Error(message);
  }
}

// src/engine/jumbf.ts
var C2PA_MANIFEST_STORE_UUID = "6332706100110010800000aa00389b71";
var C2PA_STANDARD_MANIFEST_UUID = "63326d6100110010800000aa00389b71";
var C2PA_UPDATE_MANIFEST_UUID = "6332756d00110010800000aa00389b71";
var MAX_JUMBF_LABEL_BYTES = 128;
function classifyC2paKind(typeUuid, label) {
  if (typeUuid === C2PA_MANIFEST_STORE_UUID) {
    return label === "c2pa" ? "manifest-store" : "manifest-store-unlabeled";
  }
  if (typeUuid === C2PA_STANDARD_MANIFEST_UUID) {
    return "standalone-manifest";
  }
  if (typeUuid === C2PA_UPDATE_MANIFEST_UUID) {
    return "standalone-update-manifest";
  }
  return "non-c2pa";
}
function parseJumbfDescription(jumbBody) {
  if (jumbBody.length === 0) return { status: "missing" };
  if (jumbBody.length < 8) return { status: "incomplete" };
  const view = new DataView(
    jumbBody.buffer,
    jumbBody.byteOffset,
    jumbBody.byteLength
  );
  const size32 = view.getUint32(0);
  const childType = decodeText(jumbBody.subarray(4, 8));
  if (childType !== "jumd") return { status: "missing" };
  let headerSize = 8;
  let declaredEnd;
  if (size32 === 1) {
    if (jumbBody.length < 16) return { status: "incomplete" };
    const bigSize = view.getBigUint64(8);
    if (bigSize < 16n || bigSize > BigInt(Number.MAX_SAFE_INTEGER)) {
      return { status: "incomplete" };
    }
    headerSize = 16;
    declaredEnd = Number(bigSize);
  } else if (size32 === 0) {
    declaredEnd = jumbBody.length;
  } else {
    if (size32 < 8) return { status: "incomplete" };
    declaredEnd = size32;
  }
  if (declaredEnd > jumbBody.length) {
    return { status: "incomplete" };
  }
  if (headerSize + 17 > declaredEnd) {
    return { status: "incomplete" };
  }
  const typeUuid = toHex(jumbBody.subarray(headerSize, headerSize + 16));
  const toggles = jumbBody[headerSize + 16];
  let label = null;
  if ((toggles & 2) !== 0) {
    const labelStart = headerSize + 17;
    if (labelStart >= declaredEnd) {
      return { status: "incomplete" };
    }
    const scanEnd = Math.min(declaredEnd, labelStart + MAX_JUMBF_LABEL_BYTES);
    let labelEnd = labelStart;
    while (labelEnd < scanEnd && jumbBody[labelEnd] !== 0) {
      labelEnd++;
    }
    if (labelEnd >= declaredEnd || jumbBody[labelEnd] !== 0) {
      return { status: "incomplete" };
    }
    if (labelEnd > labelStart) {
      label = decodeText(jumbBody.subarray(labelStart, labelEnd));
    }
  }
  return {
    status: "ok",
    description: {
      c2paKind: classifyC2paKind(typeUuid, label),
      typeUuid,
      label
    }
  };
}
function parseJpegApp11Segment(data) {
  if (data.length < 16) {
    return { kind: "not-jumbf" };
  }
  if (data[0] !== 74 || data[1] !== 80) {
    return { kind: "not-jumbf" };
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const boxInstance = view.getUint16(2);
  const packetSequence = view.getUint32(4);
  const lbox = view.getUint32(8);
  const tbox = decodeText(data.subarray(12, 16));
  if (packetSequence < 1 || tbox !== "jumb") {
    return { kind: "not-jumbf" };
  }
  const boxStart = 8;
  let bodyStart = 16;
  let declaredBoxEnd = data.length;
  if (lbox === 1) {
    if (data.length < 24) {
      return { kind: "not-jumbf" };
    }
    const xlbox = view.getBigUint64(16);
    if (xlbox < 16n) {
      return { kind: "not-jumbf" };
    }
    bodyStart = 24;
    declaredBoxEnd = xlbox > BigInt(Number.MAX_SAFE_INTEGER - boxStart) ? data.length : Math.min(data.length, boxStart + Number(xlbox));
  } else if (lbox === 0) {
    declaredBoxEnd = data.length;
  } else {
    if (lbox < 8) {
      return { kind: "not-jumbf" };
    }
    declaredBoxEnd = Math.min(data.length, boxStart + lbox);
  }
  const boundedBody = data.subarray(bodyStart, Math.max(bodyStart, declaredBoxEnd));
  const descriptionResult = packetSequence === 1 ? parseJumbfDescription(boundedBody) : null;
  return {
    kind: "jumbf",
    boxInstance,
    packetSequence,
    descriptionResult,
    hasTrailingBytesOutsideBox: declaredBoxEnd < data.length
  };
}

// src/engine/tiff.ts
var EXIF_TAGS = {
  270: "ImageDescription",
  271: "Make",
  272: "Model",
  274: "Orientation",
  282: "XResolution",
  283: "YResolution",
  296: "ResolutionUnit",
  305: "Software",
  306: "DateTime",
  315: "Artist",
  316: "HostComputer",
  33432: "Copyright",
  33434: "ExposureTime",
  33437: "FNumber",
  34855: "ISO",
  36864: "ExifVersion",
  36867: "DateTimeOriginal",
  36868: "DateTimeDigitized",
  36880: "OffsetTime",
  36881: "OffsetTimeOriginal",
  36882: "OffsetTimeDigitized",
  37377: "ShutterSpeedValue",
  37378: "ApertureValue",
  37380: "ExposureBiasValue",
  37383: "MeteringMode",
  37384: "LightSource",
  37385: "Flash",
  37386: "FocalLength",
  37500: "MakerNote",
  37510: "UserComment",
  40960: "FlashpixVersion",
  40961: "ColorSpace",
  40962: "PixelXDimension",
  40963: "PixelYDimension",
  41986: "ExposureMode",
  41987: "WhiteBalance",
  41989: "FocalLengthIn35mmFilm",
  42032: "CameraOwnerName",
  42033: "BodySerialNumber",
  42034: "LensSpecification",
  42035: "LensMake",
  42036: "LensModel",
  42037: "LensSerialNumber"
};
var GPS_TAGS = {
  0: "GPSVersionID",
  1: "GPSLatitudeRef",
  2: "GPSLatitude",
  3: "GPSLongitudeRef",
  4: "GPSLongitude",
  5: "GPSAltitudeRef",
  6: "GPSAltitude",
  7: "GPSTimeStamp",
  12: "GPSSpeedRef",
  13: "GPSSpeed",
  16: "GPSImgDirectionRef",
  17: "GPSImgDirection",
  18: "GPSMapDatum",
  29: "GPSDateStamp"
};
var TYPE_SIZES = {
  1: 1,
  // BYTE
  2: 1,
  // ASCII
  3: 2,
  // SHORT
  4: 4,
  // LONG
  5: 8,
  // RATIONAL
  7: 1,
  // UNDEFINED
  9: 4,
  // SLONG
  10: 8
  // SRATIONAL
};
var MAX_IFD_DEPTH = 6;
var MAX_IFD_ENTRIES = 512;
var MAX_VALUE_COUNT = 1e6;
var MAX_ARRAY_PREVIEW = 32;
var MAX_BINARY_PREVIEW = 32;
var utf16BeDecoder = new TextDecoder("utf-16be");
var utf16LeDecoder = new TextDecoder("utf-16le");
function decodeUtf16UserComment(payload, tiffLittleEndian, maxChars) {
  let offset = 0;
  let useLittleEndian = tiffLittleEndian;
  if (payload.length >= 2) {
    if (payload[0] === 254 && payload[1] === 255) {
      useLittleEndian = false;
      offset = 2;
    } else if (payload[0] === 255 && payload[1] === 254) {
      useLittleEndian = true;
      offset = 2;
    } else {
      const sampleEnd = Math.min(payload.length - payload.length % 2, 64);
      let evenZero = 0;
      let oddZero = 0;
      for (let i2 = 0; i2 < sampleEnd; i2 += 2) {
        if (payload[i2] === 0 && payload[i2 + 1] !== 0) evenZero++;
        if (payload[i2 + 1] === 0 && payload[i2] !== 0) oddZero++;
      }
      if (evenZero > oddZero) {
        useLittleEndian = false;
      } else if (oddZero > evenZero) {
        useLittleEndian = true;
      }
    }
  }
  const rawBody = payload.subarray(offset);
  const evenLength = rawBody.length - rawBody.length % 2;
  const maxBytes = (maxChars + 1) * 2;
  const slice = rawBody.subarray(0, Math.min(evenLength, maxBytes));
  const decoder = useLittleEndian ? utf16LeDecoder : utf16BeDecoder;
  const text = decoder.decode(slice).replace(/\0+$/, "");
  const truncated = text.length > maxChars || evenLength > maxBytes;
  return { text, truncated };
}
function parseTiff(data, ctx) {
  if (data.length < 8) {
    throw new Error("Truncated EXIF");
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const byteOrder = decodeText(data.subarray(0, 2));
  const little = byteOrder === "II";
  if (!little && byteOrder !== "MM") {
    throw new Error("Invalid EXIF byte order");
  }
  const bounds = (offset, size) => {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(size) || offset < 0 || size < 0 || offset + size > data.length) {
      throw new Error("Truncated EXIF");
    }
  };
  const u162 = (offset) => {
    bounds(offset, 2);
    return view.getUint16(offset, little);
  };
  const u32 = (offset) => {
    bounds(offset, 4);
    return view.getUint32(offset, little);
  };
  if (u162(2) !== 42) {
    throw new Error("Invalid TIFF header");
  }
  const maxLen = ctx.options.maxValueLength;
  const seen = /* @__PURE__ */ new Set();
  const walk = (offset, group, depth) => {
    if (!offset) return;
    if (depth > MAX_IFD_DEPTH || seen.has(offset)) {
      throw new Error("Cyclic EXIF");
    }
    seen.add(offset);
    const count = u162(offset);
    if (count > MAX_IFD_ENTRIES) {
      throw new Error("EXIF field limit");
    }
    bounds(offset + 2, count * 12 + 4);
    for (let i2 = 0; i2 < count; i2++) {
      const entryOffset = offset + 2 + i2 * 12;
      const tag = u162(entryOffset);
      const type = u162(entryOffset + 2);
      const numComponents = u32(entryOffset + 4);
      if (tag === 34665 || tag === 34853) {
        walk(
          u32(entryOffset + 8),
          tag === 34853 ? "GPS" : "EXIF",
          depth + 1
        );
        continue;
      }
      const typeSize = TYPE_SIZES[type];
      if (!typeSize) {
        ctx.markPartial();
        continue;
      }
      if (numComponents > MAX_VALUE_COUNT) {
        throw new Error("EXIF value limit");
      }
      const byteLength = numComponents * typeSize;
      const start = byteLength <= 4 ? entryOffset + 8 : u32(entryOffset + 8);
      bounds(start, byteLength);
      let value = "";
      if (type === 2) {
        value = decodeText(
          data.subarray(start, start + Math.min(byteLength, maxLen + 1))
        ).replace(/\0+$/, "");
        if (value.length > maxLen || byteLength > maxLen + 1 || byteLength === maxLen + 1 && data[start + maxLen] !== 0) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (type === 1 || type === 3 || type === 4 || type === 5 || type === 9 || type === 10) {
        const values = [];
        const decimals = [];
        const previewCount = Math.min(numComponents, MAX_ARRAY_PREVIEW);
        for (let j = 0; j < previewCount; j++) {
          const itemOffset = start + j * typeSize;
          if (type === 5 || type === 10) {
            const num = type === 10 ? view.getInt32(itemOffset, little) : u32(itemOffset);
            const den = type === 10 ? view.getInt32(itemOffset + 4, little) : u32(itemOffset + 4);
            if (den === 0) {
              values.push(`${num}/0 (unknown)`);
              decimals.push(null);
              ctx.markPartial(
                "An EXIF rational has a zero denominator; its value is unknown."
              );
            } else {
              values.push(`${num}/${den}`);
              decimals.push(num / den);
            }
          } else {
            const numeric = type === 1 ? data[itemOffset] : type === 3 ? u162(itemOffset) : type === 9 ? view.getInt32(itemOffset, little) : u32(itemOffset);
            values.push(String(numeric));
            decimals.push(numeric);
          }
        }
        value = values.join(", ");
        if (group === "GPS" && (tag === 2 || tag === 4) && numComponents === 3 && decimals.every((entry) => entry !== null)) {
          value += ` (${decimals[0]}\xB0 ${decimals[1]}\u2032 ${decimals[2]}\u2033)`;
        }
        if (numComponents > MAX_ARRAY_PREVIEW) {
          value += " \u2026";
          ctx.markPartial(
            "Some EXIF arrays are limited to their first 32 elements."
          );
        }
      } else if (type === 7 && tag === 37510 && byteLength >= 8 && decodeText(data.subarray(start, start + 8)) === "ASCII\0\0\0") {
        value = decodeText(
          data.subarray(start + 8, start + Math.min(byteLength, maxLen + 9))
        ).replace(/\0+$/, "");
        if (value.length > maxLen || byteLength > maxLen + 9) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (type === 7 && tag === 37510 && byteLength >= 8 && decodeText(data.subarray(start, start + 8)) === "UNICODE\0") {
        const decoded = decodeUtf16UserComment(
          data.subarray(start + 8, start + byteLength),
          little,
          maxLen
        );
        value = decoded.text;
        if (decoded.truncated) {
          ctx.markPartial("Some EXIF text values exceed the display limit.");
        }
      } else if (type === 7 && (tag === 36864 || tag === 40960)) {
        value = decodeText(
          data.subarray(start, start + Math.min(byteLength, maxLen + 1))
        );
      } else {
        const preview = Array.from(
          data.subarray(start, start + Math.min(byteLength, MAX_BINARY_PREVIEW))
        ).map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
        value = `${byteLength} bytes: ${preview}`;
        if (byteLength > MAX_BINARY_PREVIEW) {
          ctx.markPartial(
            "Some binary EXIF values show only the first 32 bytes."
          );
        }
      }
      const tagName = (group === "GPS" ? GPS_TAGS : EXIF_TAGS)[tag] || `0x${tag.toString(16)}`;
      ctx.addField(group, tagName, value);
    }
    const nextIfd = u32(offset + 2 + count * 12);
    if (nextIfd) {
      walk(nextIfd, "EXIF thumbnail", depth + 1);
    }
  };
  walk(u32(4), "EXIF", 0);
}

// src/engine/xmp-iptc.ts
var MAX_XMP_SCAN_CHARS = 256 * 1024;
var MAX_BIM_RESOURCES = 128;
var MAX_IPTC_DATASETS = 256;
var IPTC_APP_DATASETS = {
  5: "ObjectName",
  25: "Keywords",
  55: "DateCreated",
  60: "TimeCreated",
  80: "By-line",
  85: "By-lineTitle",
  90: "City",
  95: "Province-State",
  100: "Country-PrimaryLocationCode",
  101: "Country-PrimaryLocationName",
  105: "Headline",
  110: "Credit",
  115: "Source",
  116: "CopyrightNotice",
  120: "Caption-Abstract",
  122: "Writer-Editor"
};
function matchXmpProperty(xml, localName) {
  const attrPattern = new RegExp(
    `\\b(?:[A-Za-z0-9_-]+:)?${localName}\\s*=\\s*["']([^"'<>]{1,512})["']`
  );
  const attrMatch = attrPattern.exec(xml);
  if (attrMatch?.[1]) {
    return attrMatch[1].trim();
  }
  const resourcePattern = new RegExp(
    `<(?:[A-Za-z0-9_-]+:)?${localName}\\b[^>]{0,256}\\brdf:resource\\s*=\\s*["']([^"'<>]{1,512})["']`,
    "i"
  );
  const resourceMatch = resourcePattern.exec(xml);
  if (resourceMatch?.[1]) {
    return resourceMatch[1].trim();
  }
  const elementPattern = new RegExp(
    `<(?:[A-Za-z0-9_-]+:)?${localName}\\b[^>]{0,128}>([^<>]{1,512})<\\/(?:[A-Za-z0-9_-]+:)?${localName}>`,
    "i"
  );
  const elementMatch = elementPattern.exec(xml);
  if (elementMatch?.[1]) {
    return elementMatch[1].trim();
  }
  return null;
}
function recordXmpPacket(rawPacket, ctx, tag = "Packet") {
  const cleanPacket = rawPacket.replace(/\0+$/, "");
  ctx.addField("XMP", tag, cleanPacket);
  const scanSlice = cleanPacket.slice(0, MAX_XMP_SCAN_CHARS);
  if (cleanPacket.length > MAX_XMP_SCAN_CHARS) {
    ctx.markPartial(
      "Large XMP packet exceeded the 262,144-character (UTF-16 code units) structured-field scan window."
    );
  }
  const digitalSourceType = matchXmpProperty(scanSlice, "DigitalSourceType");
  if (digitalSourceType) {
    ctx.addField("IPTC", "DigitalSourceType", digitalSourceType);
  }
  const creatorTool = matchXmpProperty(scanSlice, "CreatorTool");
  if (creatorTool) {
    ctx.addField("XMP", "CreatorTool", creatorTool);
  }
  const credit = matchXmpProperty(scanSlice, "Credit");
  if (credit) {
    ctx.addField("XMP", "Credit", credit);
  }
  if ((/\bc2pa:/i.test(scanSlice) || /c2pa\.org/i.test(scanSlice)) && !ctx.fields.some((f) => f.group === "XMP" && f.tag === "C2PAReference")) {
    ctx.addField(
      "XMP",
      "C2PAReference",
      "XMP text references C2PA metadata (not an embedded JUMBF container box; cryptographic signature not validated)"
    );
  }
}
function parsePhotoshopApp13(data, ctx) {
  const header = "Photoshop 3.0\0";
  if (data.length <= header.length || decodeText(data.subarray(0, header.length)) !== header) {
    ctx.addField("IPTC/Photoshop", "APP13", `${data.length} bytes`);
    return;
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let cursor = header.length;
  let resourceCount = 0;
  let extractedIptc = 0;
  while (cursor + 12 <= data.length && resourceCount < MAX_BIM_RESOURCES) {
    resourceCount++;
    const signature = decodeText(data.subarray(cursor, cursor + 4));
    if (signature !== "8BIM") {
      ctx.markPartial("Non-8BIM block encountered in JPEG APP13 segment.");
      break;
    }
    const resourceId = view.getUint16(cursor + 4);
    const nameLength = data[cursor + 6];
    const paddedNameSize = nameLength + 1 + (nameLength + 1) % 2;
    const sizeOffset = cursor + 6 + paddedNameSize;
    if (sizeOffset + 4 > data.length) {
      ctx.markPartial("Truncated 8BIM resource header in JPEG APP13.");
      break;
    }
    const resourceSize = view.getUint32(sizeOffset);
    const dataStart = sizeOffset + 4;
    if (dataStart + resourceSize > data.length) {
      ctx.markPartial("Truncated 8BIM resource payload in JPEG APP13.");
      break;
    }
    if (resourceId === 1028) {
      extractedIptc += parseIptcIimBlock(
        data.subarray(dataStart, dataStart + resourceSize),
        ctx
      );
    }
    cursor = dataStart + resourceSize + resourceSize % 2;
  }
  if (extractedIptc === 0) {
    ctx.addField("IPTC/Photoshop", "APP13", `${data.length} bytes`);
  }
}
function parseIptcIimBlock(block, ctx) {
  const view = new DataView(block.buffer, block.byteOffset, block.byteLength);
  let cursor = 0;
  let datasets = 0;
  let added = 0;
  while (cursor + 5 <= block.length && datasets < MAX_IPTC_DATASETS) {
    if (block[cursor] !== 28) {
      break;
    }
    datasets++;
    const record = block[cursor + 1];
    const dataset = block[cursor + 2];
    const rawSize = view.getUint16(cursor + 3);
    cursor += 5;
    let length = rawSize;
    if ((rawSize & 32768) !== 0) {
      const lenByteCount = rawSize & 32767;
      if (lenByteCount > 4 || cursor + lenByteCount > block.length) {
        ctx.markPartial("Unsupported extended IPTC-IIM dataset length.");
        break;
      }
      length = 0;
      for (let i2 = 0; i2 < lenByteCount; i2++) {
        length = length * 256 + block[cursor + i2];
      }
      cursor += lenByteCount;
    }
    if (cursor + length > block.length) {
      ctx.markPartial("Truncated IPTC-IIM dataset payload.");
      break;
    }
    if (record === 2) {
      const tagName = IPTC_APP_DATASETS[dataset] ?? `2:${dataset}`;
      const value = decodeText(
        block.subarray(cursor, cursor + Math.min(length, ctx.options.maxValueLength + 1))
      ).replace(/\0+$/, "");
      ctx.addField("IPTC", tagName, value);
      added++;
    }
    cursor += length;
  }
  return added;
}

// src/engine/isobmff.ts
var AVIF_BRANDS = /* @__PURE__ */ new Set(["avif", "avis", "MA1B", "MA1A"]);
var HEIC_BRANDS = /* @__PURE__ */ new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1"
]);
var XMP_UUID = "be7acfcb97a942e89c71999491e3afac";
var C2PA_JUMBF_UUID = "d8fec3d61b0e483c92975828877ec481";
var MAX_BOXES = 256;
var MAX_ITEMS = 512;
var MAX_EXTENTS = 64;
var MAX_ITEM_BYTES = 4 * 1024 * 1024;
function readBox(bytes, view, offset, limit) {
  if (offset + 8 > limit) {
    throw new Error("Truncated ISOBMFF box header");
  }
  const size32 = view.getUint32(offset);
  const type = decodeText(bytes.subarray(offset + 4, offset + 8));
  let headerSize = 8;
  let boxSize;
  if (size32 === 0) {
    boxSize = limit - offset;
  } else if (size32 === 1) {
    if (offset + 16 > limit) {
      throw new Error("Truncated ISOBMFF extended box size");
    }
    const bigSize = view.getBigUint64(offset + 8);
    if (bigSize > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("ISOBMFF box size exceeds safe integer bounds");
    }
    boxSize = Number(bigSize);
    headerSize = 16;
  } else {
    boxSize = size32;
  }
  if (boxSize < headerSize || offset + boxSize > limit) {
    throw new Error(`Invalid ISOBMFF box bounds for "${type}"`);
  }
  return {
    type,
    start: offset,
    headerSize,
    end: offset + boxSize
  };
}
function readUintVariable(view, offset, size, limit) {
  if (size === 0) return 0;
  if (offset + size > limit) {
    throw new Error("Truncated ISOBMFF integer field");
  }
  if (size === 4) return view.getUint32(offset);
  if (size === 8) {
    const val = view.getBigUint64(offset);
    if (val > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("ISOBMFF 64-bit integer exceeds safe bounds");
    }
    return Number(val);
  }
  throw new Error(`Unsupported ISOBMFF field size: ${size}`);
}
function readCString(bytes, offset, limit) {
  let end = offset;
  while (end < limit && bytes[end] !== 0) {
    end++;
  }
  const value = decodeText(bytes.subarray(offset, end));
  return { value, nextOffset: end < limit ? end + 1 : end };
}
function detectIsoBmffFormat(bytes) {
  if (bytes.length < 16) return null;
  if (decodeText(bytes.subarray(4, 8)) !== "ftyp") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ftyp;
  try {
    ftyp = readBox(bytes, view, 0, bytes.length);
  } catch {
    return null;
  }
  const payloadStart = ftyp.start + ftyp.headerSize;
  if (payloadStart + 8 > ftyp.end) return null;
  const brands = [];
  brands.push(decodeText(bytes.subarray(payloadStart, payloadStart + 4)));
  for (let p = payloadStart + 8; p + 4 <= ftyp.end; p += 4) {
    brands.push(decodeText(bytes.subarray(p, p + 4)));
  }
  if (brands.some((brand) => AVIF_BRANDS.has(brand))) {
    return "avif";
  }
  if (brands.some((brand) => HEIC_BRANDS.has(brand))) {
    return "heic";
  }
  return null;
}
function parseIinf(bytes, view, box) {
  const items = /* @__PURE__ */ new Map();
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 6 > box.end) {
    throw new Error("Truncated ISOBMFF iinf box");
  }
  const version = bytes[bodyStart];
  const countSize = version === 0 ? 2 : 4;
  if (bodyStart + 4 + countSize > box.end) {
    throw new Error("Truncated ISOBMFF iinf entry count");
  }
  const entryCount = version === 0 ? view.getUint16(bodyStart + 4) : view.getUint32(bodyStart + 4);
  if (entryCount > MAX_ITEMS) {
    throw new Error("ISOBMFF item count limit exceeded");
  }
  let cursor = bodyStart + 4 + countSize;
  let parsed = 0;
  while (cursor < box.end && parsed < entryCount) {
    const child = readBox(bytes, view, cursor, box.end);
    cursor = child.end;
    if (child.type !== "infe") continue;
    parsed++;
    const infeBody = child.start + child.headerSize;
    if (infeBody + 4 > child.end) continue;
    const infeVersion = bytes[infeBody];
    if (infeVersion !== 2 && infeVersion !== 3) {
      continue;
    }
    let p = infeBody + 4;
    const idSize = infeVersion === 2 ? 2 : 4;
    if (p + idSize + 2 + 4 > child.end) {
      throw new Error("Truncated ISOBMFF infe box");
    }
    const itemId = infeVersion === 2 ? view.getUint16(p) : view.getUint32(p);
    p += idSize;
    p += 2;
    const itemType = decodeText(bytes.subarray(p, p + 4));
    p += 4;
    const nameRes = readCString(bytes, p, child.end);
    p = nameRes.nextOffset;
    let contentType = "";
    let itemUriType = "";
    if (itemType === "mime" && p < child.end) {
      const contentRes = readCString(bytes, p, child.end);
      contentType = contentRes.value;
    } else if (itemType === "uri " && p < child.end) {
      const uriRes = readCString(bytes, p, child.end);
      itemUriType = uriRes.value;
    }
    items.set(itemId, {
      itemId,
      itemType,
      itemName: nameRes.value,
      contentType,
      itemUriType
    });
  }
  return items;
}
function parseIloc(bytes, view, box) {
  const locations = /* @__PURE__ */ new Map();
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 8 > box.end) {
    throw new Error("Truncated ISOBMFF iloc box");
  }
  const version = bytes[bodyStart];
  if (version > 2) {
    throw new Error(`Unsupported ISOBMFF iloc version: ${version}`);
  }
  const sizes1 = bytes[bodyStart + 4];
  const sizes2 = bytes[bodyStart + 5];
  const offsetSize = sizes1 >>> 4 & 15;
  const lengthSize = sizes1 & 15;
  const baseOffsetSize = sizes2 >>> 4 & 15;
  const indexSize = version === 1 || version === 2 ? sizes2 & 15 : 0;
  for (const s of [offsetSize, lengthSize, baseOffsetSize, indexSize]) {
    if (s !== 0 && s !== 4 && s !== 8) {
      throw new Error(`Invalid ISOBMFF iloc field size: ${s}`);
    }
  }
  let cursor = bodyStart + 6;
  const itemCount = version < 2 ? (() => {
    if (cursor + 2 > box.end) throw new Error("Truncated iloc item count");
    const c = view.getUint16(cursor);
    cursor += 2;
    return c;
  })() : (() => {
    if (cursor + 4 > box.end) throw new Error("Truncated iloc item count");
    const c = view.getUint32(cursor);
    cursor += 4;
    return c;
  })();
  if (itemCount > MAX_ITEMS) {
    throw new Error("ISOBMFF iloc item count limit exceeded");
  }
  for (let i2 = 0; i2 < itemCount; i2++) {
    const idSize = version < 2 ? 2 : 4;
    if (cursor + idSize > box.end) throw new Error("Truncated iloc item_ID");
    const itemId = version < 2 ? view.getUint16(cursor) : view.getUint32(cursor);
    cursor += idSize;
    let constructionMethod = 0;
    if (version === 1 || version === 2) {
      if (cursor + 2 > box.end) {
        throw new Error("Truncated iloc construction_method");
      }
      constructionMethod = view.getUint16(cursor) & 15;
      cursor += 2;
    }
    if (cursor + 2 > box.end) {
      throw new Error("Truncated iloc data_reference_index");
    }
    const dataReferenceIndex = view.getUint16(cursor);
    cursor += 2;
    const baseOffset = readUintVariable(view, cursor, baseOffsetSize, box.end);
    cursor += baseOffsetSize;
    if (cursor + 2 > box.end) {
      throw new Error("Truncated iloc extent_count");
    }
    const extentCount = view.getUint16(cursor);
    cursor += 2;
    if (extentCount > MAX_EXTENTS) {
      throw new Error("ISOBMFF iloc extent limit exceeded");
    }
    const extents = [];
    for (let e = 0; e < extentCount; e++) {
      if ((version === 1 || version === 2) && indexSize > 0) {
        if (cursor + indexSize > box.end) {
          throw new Error("Truncated iloc extent_index");
        }
        cursor += indexSize;
      }
      const extentOffset = readUintVariable(view, cursor, offsetSize, box.end);
      cursor += offsetSize;
      const extentLength = readUintVariable(view, cursor, lengthSize, box.end);
      cursor += lengthSize;
      extents.push({ offset: extentOffset, length: extentLength });
    }
    locations.set(itemId, {
      itemId,
      constructionMethod,
      dataReferenceIndex,
      baseOffset,
      extents
    });
  }
  return locations;
}
function readItemPayload(bytes, location, idatPayload, ctx) {
  if (location.dataReferenceIndex !== 0) {
    ctx.markPartial(
      "External ISOBMFF data references are not followed locally."
    );
    return null;
  }
  if (location.constructionMethod !== 0 && location.constructionMethod !== 1) {
    ctx.markPartial(
      "Unsupported ISOBMFF item construction method encountered."
    );
    return null;
  }
  const source = location.constructionMethod === 1 ? idatPayload : bytes;
  if (!source) {
    throw new Error("ISOBMFF iloc references missing idat box");
  }
  let totalLength = 0;
  for (const ext of location.extents) {
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    checkBounds(source.length, start, len, "ISOBMFF item extent out of bounds");
    totalLength += len;
    if (totalLength > MAX_ITEM_BYTES) {
      ctx.markPartial(
        "An ISOBMFF metadata item exceeded the 4 MiB local inspection limit."
      );
      return null;
    }
  }
  if (location.extents.length === 1) {
    const ext = location.extents[0];
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    return source.subarray(start, start + len);
  }
  const assembled = new Uint8Array(totalLength);
  let cursor = 0;
  for (const ext of location.extents) {
    const start = location.baseOffset + ext.offset;
    const len = ext.length === 0 ? source.length - start : ext.length;
    assembled.set(source.subarray(start, start + len), cursor);
    cursor += len;
  }
  return assembled;
}
function inspectUuidBox(bytes, box, ctx) {
  const bodyStart = box.start + box.headerSize;
  if (bodyStart + 16 > box.end) {
    throw new Error("Truncated ISOBMFF uuid box");
  }
  const uuid = toHex(bytes.subarray(bodyStart, bodyStart + 16));
  const payload = bytes.subarray(bodyStart + 16, box.end);
  if (uuid === XMP_UUID) {
    recordXmpPacket(decodeText(payload), ctx);
  } else if (uuid === C2PA_JUMBF_UUID) {
    ctx.addField(
      "C2PA candidate",
      "uuid",
      "ISOBMFF C2PA JUMBF box present; cryptographic signature not validated"
    );
  } else {
    ctx.markPartial();
    ctx.addField("Unparsed ISOBMFF", `uuid:${uuid}`, `${payload.length} bytes`);
  }
}
function recordIsoBmffJumb(res, tag, kindLabel, ctx) {
  if (!res || res.status === "missing") {
    ctx.markPartial(
      `ISOBMFF JUMBF ${kindLabel} missing a leading jumd description box.`
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (missing jumd description box)`
    );
    return;
  }
  if (res.status === "incomplete") {
    ctx.markPartial(
      `ISOBMFF JUMBF ${kindLabel} has an incomplete or truncated jumd description box.`
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (incomplete jumd description box)`
    );
    return;
  }
  const desc = res.description;
  if (desc.c2paKind === "manifest-store") {
    ctx.addField(
      "C2PA candidate",
      tag,
      `ISOBMFF C2PA JUMBF manifest store ${kindLabel} present; cryptographic signature not validated`
    );
  } else if (desc.c2paKind === "manifest-store-unlabeled") {
    ctx.markPartial(
      `ISOBMFF C2PA manifest-store UUID found without standard "c2pa" JUMBF label.`
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `C2PA manifest-store UUID present without standard "c2pa" label (ISOBMFF ${kindLabel}; cryptographic signature not validated)`
    );
  } else if (desc.c2paKind === "standalone-manifest") {
    ctx.markPartial(
      `Standalone C2PA JUMBF manifest (c2ma) found in ISOBMFF ${kindLabel} without a manifest store wrapper.`
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `Standalone C2PA JUMBF manifest marker present without manifest store wrapper (ISOBMFF ${kindLabel}; cryptographic signature not validated)`
    );
  } else if (desc.c2paKind === "standalone-update-manifest") {
    ctx.markPartial(
      `Standalone C2PA JUMBF update manifest (c2um) found in ISOBMFF ${kindLabel} without a manifest store wrapper.`
    );
    ctx.addField(
      "C2PA candidate",
      tag,
      `Standalone C2PA JUMBF update manifest marker present without manifest store wrapper (ISOBMFF ${kindLabel}; cryptographic signature not validated)`
    );
  } else {
    ctx.markPartial(
      `Non-C2PA ISOBMFF JUMBF ${kindLabel} payload was not interpreted.`
    );
    ctx.addField(
      "JUMBF",
      tag,
      `ISOBMFF JUMBF ${kindLabel} present (non-C2PA, type ${desc.typeUuid}${desc.label ? `, label "${desc.label}"` : ""})`
    );
  }
}
function inspectMetaBox(bytes, view, metaBox, ctx) {
  const bodyStart = metaBox.start + metaBox.headerSize;
  if (bodyStart + 4 > metaBox.end) {
    throw new Error("Truncated ISOBMFF meta box");
  }
  let cursor = bodyStart + 4;
  let childCount = 0;
  let itemInfos = null;
  let itemLocations = null;
  let idatPayload = null;
  while (cursor < metaBox.end) {
    if (++childCount > MAX_BOXES) {
      throw new Error("ISOBMFF meta child box limit exceeded");
    }
    const child = readBox(bytes, view, cursor, metaBox.end);
    cursor = child.end;
    if (child.type === "iinf") {
      itemInfos = parseIinf(bytes, view, child);
    } else if (child.type === "iloc") {
      itemLocations = parseIloc(bytes, view, child);
    } else if (child.type === "idat") {
      idatPayload = bytes.subarray(child.start + child.headerSize, child.end);
    } else if (child.type === "uuid") {
      inspectUuidBox(bytes, child, ctx);
    } else if (child.type === "c2pa") {
      ctx.addField(
        "C2PA candidate",
        child.type,
        "ISOBMFF C2PA box present; cryptographic signature not validated"
      );
    } else if (child.type === "jumb") {
      recordIsoBmffJumb(
        parseJumbfDescription(
          bytes.subarray(child.start + child.headerSize, child.end)
        ),
        "jumb",
        "box",
        ctx
      );
    }
  }
  if (!itemInfos) return;
  for (const info of itemInfos.values()) {
    const isExif = info.itemType === "Exif";
    const isXmpMime = info.itemType === "mime" && /rdf\+xml|xmp/i.test(info.contentType);
    const isC2paItem = info.itemType === "c2pa" || info.itemType === "mime" && /c2pa/i.test(info.contentType) || info.itemType === "uri " && /c2pa/i.test(info.itemUriType);
    const isGenericJumbItem = !isC2paItem && (info.itemType === "jumb" || info.itemType === "mime" && /jumb/i.test(info.contentType) || info.itemType === "uri " && /jumb/i.test(info.itemUriType));
    if (!isExif && !isXmpMime && !isC2paItem && !isGenericJumbItem) {
      continue;
    }
    if (isC2paItem) {
      ctx.addField(
        "C2PA candidate",
        info.itemType.trim(),
        "ISOBMFF C2PA item present; cryptographic signature not validated"
      );
      continue;
    }
    if (isGenericJumbItem) {
      const location2 = itemLocations?.get(info.itemId);
      const payload2 = location2 ? readItemPayload(bytes, location2, idatPayload, ctx) : null;
      recordIsoBmffJumb(
        payload2 ? parseJumbfDescription(payload2) : null,
        info.itemType.trim(),
        "item",
        ctx
      );
      continue;
    }
    const location = itemLocations?.get(info.itemId);
    if (!location) {
      ctx.markPartial(
        `ISOBMFF metadata item ${info.itemId} (${info.itemType}) has no iloc entry.`
      );
      continue;
    }
    const payload = readItemPayload(bytes, location, idatPayload, ctx);
    if (!payload) continue;
    if (isExif) {
      if (payload.length < 4) {
        throw new Error("Truncated ISOBMFF Exif item header");
      }
      const exifView = new DataView(
        payload.buffer,
        payload.byteOffset,
        payload.byteLength
      );
      const tiffOffset = exifView.getUint32(0);
      const tiffStart = 4 + tiffOffset;
      if (tiffStart >= payload.length) {
        throw new Error("ISOBMFF Exif TIFF header offset out of bounds");
      }
      parseTiff(payload.subarray(tiffStart), ctx);
    } else if (isXmpMime) {
      recordXmpPacket(decodeText(payload), ctx);
    }
  }
}
function inspectIsoBmff(bytes, ctx) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = 0;
  let boxCount = 0;
  while (cursor < bytes.length) {
    if (++boxCount > MAX_BOXES) {
      throw new Error("ISOBMFF top-level box limit exceeded");
    }
    const box = readBox(bytes, view, cursor, bytes.length);
    cursor = box.end;
    if (box.type === "meta") {
      inspectMetaBox(bytes, view, box, ctx);
    } else if (box.type === "uuid") {
      inspectUuidBox(bytes, box, ctx);
    } else if (box.type === "c2pa") {
      ctx.addField(
        "C2PA candidate",
        box.type,
        "ISOBMFF C2PA box present; cryptographic signature not validated"
      );
    } else if (box.type === "jumb") {
      recordIsoBmffJumb(
        parseJumbfDescription(
          bytes.subarray(box.start + box.headerSize, box.end)
        ),
        "jumb",
        "box",
        ctx
      );
    } else if (box.type === "moov") {
      ctx.markPartial(
        "ISOBMFF sequence container (moov) metadata tracks were not fully interpreted."
      );
    } else if (box.type !== "ftyp" && box.type !== "mdat" && box.type !== "free" && box.type !== "skip") {
      ctx.markPartial();
      ctx.addField(
        "Unparsed ISOBMFF",
        box.type,
        `${box.end - box.start - box.headerSize} bytes`
      );
    }
  }
}

// src/engine/index.ts
var DEFAULT_OPTIONS = {
  maxFileBytes: 30 * 1024 * 1024,
  maxFields: 512,
  maxValueLength: 4096,
  maxInflateBytes: 1024 * 1024
};
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var STANDARD_PNG_CHUNKS = /* @__PURE__ */ new Set([
  "IHDR",
  "IDAT",
  "IEND",
  "PLTE",
  "tRNS",
  "sRGB",
  "gAMA",
  "cHRM",
  "pHYs"
]);
var STANDARD_WEBP_CHUNKS = /* @__PURE__ */ new Set([
  "EXIF",
  "XMP ",
  "VP8 ",
  "VP8L",
  "VP8X",
  "ALPH"
]);
var SCOPE_DISCLAIMER = "Container inspection only. No AI probability scoring, invisible-watermark detection (e.g., SynthID), alpha-channel steganography inspection, or cryptographic C2PA signature validation.";
function formatByteLimit(maxBytes) {
  if (maxBytes >= 1024 * 1024 && maxBytes % (1024 * 1024) === 0) {
    return `${maxBytes / (1024 * 1024)} MiB`;
  }
  return `${maxBytes.toLocaleString("en-US")} bytes`;
}
function resolveOptions(options) {
  return {
    maxFileBytes: options?.maxFileBytes ?? DEFAULT_OPTIONS.maxFileBytes,
    maxFields: options?.maxFields ?? DEFAULT_OPTIONS.maxFields,
    maxValueLength: options?.maxValueLength ?? DEFAULT_OPTIONS.maxValueLength,
    maxInflateBytes: options?.maxInflateBytes ?? DEFAULT_OPTIONS.maxInflateBytes
  };
}
function detectFormat(input) {
  const bytes = toUint8Array(input);
  if (bytes.length >= 2 && bytes[0] === 255 && bytes[1] === 216) {
    return "jpeg";
  }
  if (bytes.length >= PNG_SIGNATURE.length && PNG_SIGNATURE.every((byte, idx) => bytes[idx] === byte)) {
    return "png";
  }
  if (bytes.length >= 12 && decodeText(bytes.subarray(0, 4)) === "RIFF" && decodeText(bytes.subarray(8, 12)) === "WEBP") {
    return "webp";
  }
  const isoFormat = detectIsoBmffFormat(bytes);
  if (isoFormat) {
    return isoFormat;
  }
  return "unknown";
}
function inspectJpeg(bytes, ctx) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 2;
  let ended = false;
  const jumbfBoxes = /* @__PURE__ */ new Map();
  while (p < bytes.length) {
    checkBounds(bytes.length, p, 2);
    if (bytes[p++] !== 255) {
      throw new Error("Invalid JPEG marker");
    }
    while (p < bytes.length && bytes[p] === 255) p++;
    checkBounds(bytes.length, p, 1);
    const marker = bytes[p++];
    if (marker === 217) {
      ended = true;
      break;
    }
    if (marker === 218) {
      checkBounds(bytes.length, p, 2);
      const scanHeader = view.getUint16(p);
      if (scanHeader < 6) {
        throw new Error("Invalid JPEG scan header");
      }
      checkBounds(bytes.length, p, scanHeader);
      p += scanHeader;
      while (p < bytes.length) {
        if (bytes[p] !== 255) {
          p++;
          continue;
        }
        const markerStart = p;
        while (p < bytes.length && bytes[p] === 255) p++;
        checkBounds(bytes.length, p, 1);
        if (bytes[p] === 0 || bytes[p] >= 208 && bytes[p] <= 215) {
          p++;
          continue;
        }
        p = markerStart;
        break;
      }
      continue;
    }
    if (marker === 1 || marker >= 208 && marker <= 215) {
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
    if (marker === 225 && headerPreview.startsWith("Exif\0\0")) {
      parseTiff(data.subarray(6), ctx);
    } else if (marker === 225 && headerPreview.startsWith("http://ns.adobe.com/xap/1.0/\0")) {
      recordXmpPacket(decodeText(data.subarray(29)), ctx);
    } else if (marker === 225 && headerPreview.startsWith("http://ns.adobe.com/xmp/extension/\0")) {
      const xmlOffset = data.length > 75 ? 75 : 35;
      recordXmpPacket(decodeText(data.subarray(xmlOffset)), ctx, "ExtendedPacket");
    } else if (marker === 225 && headerPreview.includes("xap")) {
      recordXmpPacket(decodeText(data), ctx);
    } else if (marker === 235) {
      const parsed = parseJpegApp11Segment(data);
      if (parsed.kind === "not-jumbf") {
        ctx.markPartial();
        ctx.addField("Unparsed JPEG", "APP11", `${data.length} bytes`);
      } else {
        const entry = jumbfBoxes.get(parsed.boxInstance) ?? {
          segments: 0,
          descriptionResult: null
        };
        entry.segments++;
        if (parsed.packetSequence === 1) {
          entry.descriptionResult = parsed.descriptionResult;
        }
        if (parsed.hasTrailingBytesOutsideBox) {
          ctx.markPartial(
            "JPEG APP11 segment contains trailing bytes outside the enclosing JUMBF box's declared length."
          );
        }
        jumbfBoxes.set(parsed.boxInstance, entry);
      }
    } else if (marker === 237) {
      parsePhotoshopApp13(data, ctx);
    } else if (marker === 254) {
      ctx.addField("Comment", "JPEG", decodeText(data));
    } else if (marker >= 225 && marker <= 239) {
      ctx.markPartial();
      ctx.addField("Unparsed JPEG", `APP${marker - 224}`, `${data.length} bytes`);
    }
    p += segmentLength;
  }
  if (!ended) {
    throw new Error("Truncated JPEG");
  }
  for (const entry of jumbfBoxes.values()) {
    const segLabel = entry.segments === 1 ? "1 APP11 segment" : `${entry.segments} APP11 segments grouped by En; sequence-1 jumd header inspected without payload reassembly`;
    const res = entry.descriptionResult;
    if (!res || res.status === "missing") {
      ctx.markPartial(
        "JPEG XT APP11 JUMBF sequence-1 jumd description box was missing; multi-segment payloads are grouped by En without byte-stream reassembly."
      );
      ctx.addField(
        "JUMBF",
        "APP11",
        `JPEG XT JUMBF box present (missing sequence-1 jumd description box; ${segLabel})`
      );
    } else if (res.status === "incomplete") {
      ctx.markPartial(
        "JPEG XT APP11 JUMBF description box (jumd) was incomplete or fragmented across packets; payloads are not byte-reassembled."
      );
      ctx.addField(
        "JUMBF",
        "APP11",
        `JPEG XT JUMBF box present (incomplete or fragmented jumd description box in sequence 1; ${segLabel})`
      );
    } else {
      const desc = res.description;
      if (desc.c2paKind === "manifest-store") {
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `C2PA JUMBF manifest store marker present (${segLabel}; cryptographic signature not validated)`
        );
      } else if (desc.c2paKind === "manifest-store-unlabeled") {
        ctx.markPartial(
          'C2PA manifest-store UUID found in JPEG APP11 without the standard "c2pa" JUMBF label.'
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `C2PA manifest-store UUID present without standard "c2pa" label (${desc.label ? `label "${desc.label}"; ` : ""}${segLabel}; cryptographic signature not validated)`
        );
      } else if (desc.c2paKind === "standalone-manifest") {
        ctx.markPartial(
          "Standalone C2PA JUMBF manifest (c2ma) found without a C2PA manifest store wrapper."
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `Standalone C2PA JUMBF manifest marker present without manifest store wrapper (${segLabel}; cryptographic signature not validated)`
        );
      } else if (desc.c2paKind === "standalone-update-manifest") {
        ctx.markPartial(
          "Standalone C2PA JUMBF update manifest (c2um) found without a C2PA manifest store wrapper."
        );
        ctx.addField(
          "C2PA candidate",
          "APP11",
          `Standalone C2PA JUMBF update manifest marker present without manifest store wrapper (${segLabel}; cryptographic signature not validated)`
        );
      } else {
        ctx.markPartial(
          "Non-C2PA JPEG XT JUMBF box payload was not interpreted."
        );
        ctx.addField(
          "JUMBF",
          "APP11",
          `JPEG XT JUMBF box present (non-C2PA, type ${desc.typeUuid}${desc.label ? `, label "${desc.label}"` : ""}; ${segLabel})`
        );
      }
    }
  }
  if (p !== bytes.length) {
    ctx.markPartial("Bytes after JPEG EOI were not interpreted.");
    ctx.addField("Unparsed JPEG", "Trailer", `${bytes.length - p} trailing bytes`);
  }
}
function inspectPng(bytes, ctx) {
  checkBounds(bytes.length, 0, 8);
  if (!PNG_SIGNATURE.every((b, i2) => bytes[i2] === b)) {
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
        const translatedEnd = languageEnd >= 0 ? content.indexOf(0, languageEnd + 1) : -1;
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
            error instanceof Error ? error.message : "Text expansion failed"
          );
          ctx.addField(
            "PNG",
            keyword,
            "Compressed text present; expansion could not complete"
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
        data.byteLength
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
        `${year}-${month}-${day}T${hour}:${minute}:${second}Z`
      );
    } else if (chunkType === "caBX") {
      ctx.addField(
        "C2PA candidate",
        "caBX",
        "C2PA caBX chunk present; cryptographic signature not validated"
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
function inspectWebp(bytes, ctx) {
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
    const paddedLength = chunkLength + chunkLength % 2;
    checkBounds(bytes.length, p + 8, paddedLength);
    const data = bytes.subarray(p + 8, p + 8 + chunkLength);
    if (chunkType === "EXIF") {
      const hasExifHeader = data.length >= 6 && decodeText(data.subarray(0, 6)) === "Exif\0\0";
      parseTiff(hasExifHeader ? data.subarray(6) : data, ctx);
    } else if (chunkType === "XMP ") {
      recordXmpPacket(decodeText(data), ctx);
    } else if (chunkType === "C2PA") {
      ctx.addField(
        "C2PA candidate",
        "C2PA",
        "WebP C2PA RIFF chunk present; cryptographic signature not validated"
      );
    } else if (!STANDARD_WEBP_CHUNKS.has(chunkType)) {
      ctx.markPartial();
      ctx.addField("Unparsed WebP", chunkType, `${chunkLength} bytes`);
    }
    p += 8 + paddedLength;
  }
}
function buildSummary(fields) {
  const hasExif = fields.some(
    (f) => f.group === "EXIF" || f.group === "EXIF thumbnail"
  );
  const hasGps = fields.some((f) => f.group === "GPS");
  const hasXmp = fields.some((f) => f.group === "XMP");
  const hasIptc = fields.some(
    (f) => f.group === "IPTC" || f.group === "IPTC/Photoshop"
  );
  const hasC2paCandidate = fields.some((f) => f.group === "C2PA candidate");
  const digitalSourceField = fields.find(
    (f) => f.group === "IPTC" && f.tag === "DigitalSourceType"
  );
  const digitalSourceType = digitalSourceField ? digitalSourceField.value : null;
  const aiSignals = /* @__PURE__ */ new Set();
  const provenance = /* @__PURE__ */ new Set();
  const hasComfy = fields.some(
    (f) => f.group === "PNG" && (f.tag === "workflow" || f.tag === "prompt") && f.value.trimStart().startsWith("{")
  );
  if (hasComfy) {
    aiSignals.add("ComfyUI (PNG workflow/prompt JSON)");
  }
  const hasA1111 = fields.some(
    (f) => f.group === "PNG" && f.tag === "parameters" || f.group === "EXIF" && f.tag === "UserComment" && f.value.includes("Steps:") && f.value.includes("Sampler:")
  );
  if (hasA1111) {
    aiSignals.add("AUTOMATIC1111 / SD WebUI (generation parameters)");
  }
  const hasNovelAi = fields.some(
    (f) => f.group === "PNG" && (f.tag === "Software" && /novelai/i.test(f.value) || f.tag === "Source" && /novelai/i.test(f.value))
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
    const hasStandaloneManifest = c2paFields.some(
      (f) => f.value.startsWith("Standalone C2PA JUMBF manifest marker")
    );
    const hasStandaloneUpdate = c2paFields.some(
      (f) => f.value.startsWith("Standalone C2PA JUMBF update manifest marker")
    );
    const hasUnlabeledStore = c2paFields.some(
      (f) => f.value.includes('without standard "c2pa" label')
    );
    const hasStandardStoreOrContainer = c2paFields.some(
      (f) => !f.value.startsWith("Standalone C2PA JUMBF ") && !f.value.includes('without standard "c2pa" label')
    );
    if (hasStandardStoreOrContainer) {
      provenance.add("C2PA/JUMBF container marker (signature not validated)");
    }
    if (hasUnlabeledStore) {
      provenance.add(
        'C2PA manifest-store UUID without standard "c2pa" label (signature not validated)'
      );
    }
    if (hasStandaloneManifest) {
      provenance.add(
        "Standalone C2PA JUMBF manifest marker without manifest store wrapper (signature not validated)"
      );
    }
    if (hasStandaloneUpdate) {
      provenance.add(
        "Standalone C2PA JUMBF update manifest marker without manifest store wrapper (signature not validated)"
      );
    }
  }
  const hasXmpC2paReference = fields.some(
    (f) => f.group === "XMP" && f.tag === "C2PAReference"
  );
  if (hasXmpC2paReference) {
    provenance.add(
      "XMP C2PA reference (not an embedded JUMBF container box; signature not validated)"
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
    fieldCount: fields.length
  };
}
function inspectImage(input, options) {
  const bytes = toUint8Array(input);
  const resolved = resolveOptions(options);
  const format = detectFormat(bytes);
  const fields = [];
  const notes = [];
  let partial = false;
  const addNote = (note) => {
    if (note && !notes.includes(note)) {
      notes.push(note);
    }
  };
  const ctx = {
    options: resolved,
    fields,
    notes,
    markPartial: (note) => {
      partial = true;
      if (note) addNote(note);
    },
    addField: (group, tag, value) => {
      if (fields.length >= resolved.maxFields) {
        throw new Error("Field limit exceeded");
      }
      if (value.length > resolved.maxValueLength) {
        partial = true;
        addNote(
          `Some metadata values are truncated to ${resolved.maxValueLength} characters.`
        );
      }
      fields.push({
        group,
        tag,
        value: value.slice(0, resolved.maxValueLength)
      });
    },
    addNote
  };
  try {
    if (bytes.length > resolved.maxFileBytes) {
      throw new Error(
        `File exceeds ${formatByteLimit(resolved.maxFileBytes)} limit`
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
          "Unrecognized or unsupported image container format; no clean metadata verdict is available."
        ]
      };
    }
    addNote(SCOPE_DISCLAIMER);
    return {
      format,
      byteLength: bytes.length,
      status: partial ? "partial" : "complete",
      summary: buildSummary(fields),
      fields,
      notes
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
        error instanceof Error ? error.message : "Inspection failed"
      ]
    };
  }
}

// src/audit.ts
var CAMERA_SERIAL_TAGS = /* @__PURE__ */ new Set(["BodySerialNumber", "LensSerialNumber"]);
function formatByteLimit2(maxBytes) {
  if (maxBytes >= 1024 * 1024 && maxBytes % (1024 * 1024) === 0) {
    return `${maxBytes / (1024 * 1024)} MiB`;
  }
  return `${maxBytes.toLocaleString("en-US")} bytes`;
}
function uniqueSorted(values) {
  return Array.from(new Set(values)).sort(
    (a, b) => a < b ? -1 : a > b ? 1 : 0
  );
}
function analyzeInspectionReport(relPath, report, policy) {
  const gpsTags = [];
  const cameraSerialTags = [];
  const aiPromptTags = [];
  const c2paMarkers = [];
  for (const field of report.fields) {
    if (field.group === "GPS") {
      gpsTags.push(field.tag);
    }
    if ((field.group === "EXIF" || field.group === "EXIF thumbnail") && CAMERA_SERIAL_TAGS.has(field.tag) && field.value.trim().length > 0) {
      cameraSerialTags.push(field.tag);
    }
    if (field.group === "PNG" && (field.tag === "prompt" || field.tag === "workflow") && field.value.trimStart().startsWith("{")) {
      aiPromptTags.push(`PNG:${field.tag}`);
    } else if (field.group === "PNG" && field.tag === "parameters" && field.value.trim().length > 0) {
      aiPromptTags.push("PNG:parameters");
    } else if (field.group === "EXIF" && field.tag === "UserComment" && field.value.includes("Steps:") && field.value.includes("Sampler:")) {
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
  const violations = [];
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
      fieldCount: report.summary.fieldCount
    },
    notes: [...report.notes],
    violations
  };
}
function formatSafeFsError(error, fallback) {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)) {
    return `${fallback} (${error.code})`;
  }
  return fallback;
}
function buildTerminalErrorReport(byteLength, note) {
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
      fieldCount: 0
    },
    fields: [],
    notes: [note]
  };
}
function inspectDiscoveredFile(file, policy) {
  let stat;
  try {
    stat = lstatSync(file.absPath);
  } catch (error) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        0,
        formatSafeFsError(error, "Unable to stat file")
      ),
      policy
    );
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        0,
        "Refused to read non-regular file or symbolic link."
      ),
      policy
    );
  }
  if (stat.size > policy.maxFileBytes) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        stat.size,
        `File exceeds ${formatByteLimit2(policy.maxFileBytes)} limit (${stat.size} bytes)`
      ),
      policy
    );
  }
  let buffer;
  try {
    buffer = readFileSync(file.absPath);
  } catch (error) {
    return analyzeInspectionReport(
      file.relPath,
      buildTerminalErrorReport(
        stat.size,
        formatSafeFsError(error, "Unable to read file")
      ),
      policy
    );
  }
  const report = inspectImage(buffer, { maxFileBytes: policy.maxFileBytes });
  return analyzeInspectionReport(file.relPath, report, policy);
}
function auditFiles(files, policy) {
  const results = [];
  const totals = {
    scannedCount: files.length,
    gpsCount: 0,
    aiPromptCount: 0,
    cameraSerialCount: 0,
    c2paCandidateCount: 0,
    aiGeneratorCount: 0,
    partialCount: 0,
    errorCount: 0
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
  const failureReasons = [];
  if (totals.errorCount > 0) {
    failureReasons.push(
      `${totals.errorCount} file(s) failed reading, container parsing, or max-file-bytes limit`
    );
  }
  if (policy.failOnGps && totals.gpsCount > 0) {
    failureReasons.push(
      `${totals.gpsCount} file(s) contain EXIF GPS coordinates (fail-on-gps=true)`
    );
  }
  if (policy.failOnAiPrompt && totals.aiPromptCount > 0) {
    failureReasons.push(
      `${totals.aiPromptCount} file(s) contain embedded AI prompt/workflow chunks (fail-on-ai-prompt=true)`
    );
  }
  if (policy.failOnCameraSerial && totals.cameraSerialCount > 0) {
    failureReasons.push(
      `${totals.cameraSerialCount} file(s) contain camera serial numbers (fail-on-camera-serial=true)`
    );
  }
  if (policy.failOnPartial && totals.partialCount > 0) {
    failureReasons.push(
      `${totals.partialCount} file(s) returned partial inspection status (fail-on-partial=true)`
    );
  }
  return {
    totals,
    failed: failureReasons.length > 0,
    failureReasons,
    files: results
  };
}

// src/github-actions.ts
import { appendFileSync } from "node:fs";
function readInput(name, env, fallback = "") {
  const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  const raw = env[key];
  if (raw === void 0) {
    return fallback;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}
function parseBooleanInput(name, raw, defaultValue) {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "") return defaultValue;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  throw new Error(
    `Invalid boolean input "${name}": expected "true" or "false", got "${raw}".`
  );
}
function parsePositiveIntInput(name, raw, defaultValue, min, max2) {
  const trimmed = raw.trim();
  if (trimmed === "") return defaultValue;
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Invalid integer input "${name}": expected a positive base-10 integer, got "${raw}".`
    );
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < min || value > max2) {
    throw new Error(
      `Input "${name}" out of range: expected integer between ${min} and ${max2}, got ${trimmed}.`
    );
  }
  return value;
}
function parsePathListInput(raw) {
  const items = raw.split(/[,\r\n]+/).map((entry) => entry.trim()).filter((entry) => entry.length > 0);
  return items.length > 0 ? items : ["."];
}
function escapeCommandData(value) {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function escapeCommandProperty(value) {
  return escapeCommandData(value).replace(/:/g, "%3A").replace(/,/g, "%2C");
}
function formatAnnotation(level, message, options) {
  const props = [];
  if (options?.file) {
    props.push(`file=${escapeCommandProperty(options.file)}`);
  }
  if (options?.title) {
    props.push(`title=${escapeCommandProperty(options.title)}`);
  }
  const propSegment = props.length > 0 ? ` ${props.join(",")}` : "";
  return `::${level}${propSegment}::${escapeCommandData(message)}`;
}
function chooseSafeDelimiter(value) {
  let index = 1;
  while (true) {
    const candidate = `EOF_METADATA_AUDIT_${index}`;
    if (!value.includes(candidate)) {
      return candidate;
    }
    index++;
  }
}
function writeOutputs(outputs, env) {
  const outputPath = env.GITHUB_OUTPUT?.trim();
  if (!outputPath) return;
  const lines = [];
  for (const [name, rawValue] of Object.entries(outputs)) {
    if (!/^[A-Za-z0-9_-]+$/.test(name)) {
      throw new Error(`Invalid GitHub Action output name: "${name}".`);
    }
    const value = String(rawValue);
    const delimiter = chooseSafeDelimiter(value);
    lines.push(`${name}<<${delimiter}
${value}
${delimiter}
`);
  }
  appendFileSync(outputPath, lines.join(""), "utf8");
}
function writeStepSummary(markdown, env) {
  const summaryPath = env.GITHUB_STEP_SUMMARY?.trim();
  if (!summaryPath) return;
  const content = markdown.endsWith("\n") ? markdown : `${markdown}
`;
  appendFileSync(summaryPath, content, "utf8");
}

// src/scanner.ts
import {
  lstatSync as lstatSync2,
  mkdirSync,
  readdirSync,
  realpathSync,
  writeFileSync
} from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
var SUPPORTED_IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".heic",
  ".heif"
]);
var SKIPPED_DIRECTORY_NAMES = /* @__PURE__ */ new Set([".git", "node_modules"]);
function toPosixRelative(relPath) {
  return relPath.split(sep).join("/");
}
function isContainedInWorkspace(workspaceRootReal, candidatePath) {
  const rel = relative(workspaceRootReal, candidatePath);
  if (rel === "") return true;
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    return false;
  }
  return true;
}
function assertRelativeWorkspaceSyntax(rawPath, label) {
  const trimmed = rawPath.trim();
  if (trimmed.length === 0) {
    throw new Error(`Empty path provided for ${label}.`);
  }
  if (trimmed.includes("\0")) {
    throw new Error(`Invalid NUL byte in ${label} path.`);
  }
  if (isAbsolute(trimmed) || trimmed.startsWith("/") || trimmed.startsWith("\\") || /^[A-Za-z]:/.test(trimmed)) {
    throw new Error(
      `Path traversal / absolute path rejected for ${label}: "${rawPath}" must be relative to workspace root.`
    );
  }
  return trimmed;
}
function resolveSafeWorkspacePath(workspaceRoot, rawPath, options) {
  const label = options?.label ?? "paths";
  const cleaned = assertRelativeWorkspaceSyntax(rawPath, label);
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const candidateAbs = resolve(workspaceRootReal, cleaned);
  if (!isContainedInWorkspace(workspaceRootReal, candidateAbs)) {
    throw new Error(
      `Path traversal rejected for ${label}: "${rawPath}" resolves outside workspace root.`
    );
  }
  const relOs = relative(workspaceRootReal, candidateAbs);
  const relPosix = toPosixRelative(relOs);
  if (options?.forbidWorkspaceRoot && relPosix === "") {
    throw new Error(
      `Invalid ${label}: "${rawPath}" must point to a file inside the workspace, not the workspace root directory.`
    );
  }
  if (options?.forbidGitDir && (relPosix === ".git" || relPosix.startsWith(".git/"))) {
    throw new Error(
      `Refusing to access .git directory for ${label}: "${rawPath}".`
    );
  }
  return {
    absPath: candidateAbs,
    relPath: relPosix
  };
}
function tryLstat(path) {
  try {
    return lstatSync2(path);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
function assertNoEscapingAncestorSymlinks(workspaceRootReal, relPosix, label, forbidAnySymlink) {
  if (relPosix === "") return;
  const segments = relPosix.split("/").filter((s) => s.length > 0);
  let cursor = workspaceRootReal;
  for (let i2 = 0; i2 < segments.length - 1; i2++) {
    cursor = join(cursor, segments[i2]);
    const stat = tryLstat(cursor);
    if (!stat) {
      break;
    }
    if (stat.isSymbolicLink()) {
      if (forbidAnySymlink) {
        throw new Error(
          `Refusing to traverse symbolic link in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`
        );
      }
      let targetReal;
      try {
        targetReal = realpathSync(cursor);
      } catch {
        throw new Error(
          `Refusing to traverse dangling symbolic link in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`
        );
      }
      if (!isContainedInWorkspace(workspaceRootReal, targetReal)) {
        throw new Error(
          `Path traversal via symbolic link rejected in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}" points outside workspace root.`
        );
      }
      throw new Error(
        `Refusing to traverse symbolic link directory in ${label}: "${toPosixRelative(relative(workspaceRootReal, cursor))}".`
      );
    }
    if (!stat.isDirectory()) {
      throw new Error(
        `Invalid ${label} parent segment (not a directory): "${toPosixRelative(relative(workspaceRootReal, cursor))}".`
      );
    }
  }
}
function discoverImageFiles(workspaceRoot, configuredPaths, maxFiles) {
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const files = [];
  const seenFiles = /* @__PURE__ */ new Set();
  const skippedSymlinkPaths = [];
  let skippedSymlinks = 0;
  let skippedIgnoredDirs = 0;
  let truncatedByMaxFiles = false;
  const recordFile = (absPath, relPath) => {
    if (seenFiles.has(relPath)) return true;
    if (files.length >= maxFiles) {
      truncatedByMaxFiles = true;
      return false;
    }
    seenFiles.add(relPath);
    files.push({ absPath, relPath });
    return true;
  };
  const walkDirectory = (dirAbs, dirRelPosix) => {
    const entries = readdirSync(dirAbs, { withFileTypes: true }).sort(
      (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0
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
      label: "paths"
    });
    assertNoEscapingAncestorSymlinks(
      workspaceRootReal,
      resolved.relPath,
      "paths",
      false
    );
    let stat;
    try {
      stat = lstatSync2(resolved.absPath);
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
  files.sort(
    (a, b) => a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0
  );
  return {
    workspaceRoot: workspaceRootReal,
    files,
    skippedSymlinks,
    skippedSymlinkPaths,
    skippedIgnoredDirs,
    truncatedByMaxFiles
  };
}
function writeSafeWorkspaceJson(workspaceRoot, rawOutputPath, payload, options) {
  const workspaceRootReal = realpathSync(resolve(workspaceRoot));
  const resolved = resolveSafeWorkspacePath(workspaceRootReal, rawOutputPath, {
    label: "json-output",
    forbidGitDir: true,
    forbidWorkspaceRoot: true
  });
  const ext = extname(resolved.relPath).toLowerCase();
  if (SUPPORTED_IMAGE_EXTENSIONS.has(ext) || ext !== ".json") {
    throw new Error(
      `Invalid json-output path: "${resolved.relPath}" must end with ".json" and cannot target an image or non-JSON file.`
    );
  }
  if (options?.protectedRelPaths) {
    const lowerTarget = resolved.relPath.toLowerCase();
    for (const protectedPath of options.protectedRelPaths) {
      if (protectedPath === resolved.relPath || protectedPath.toLowerCase() === lowerTarget) {
        throw new Error(
          `Refusing to overwrite scanned input file with json-output: "${resolved.relPath}".`
        );
      }
    }
  }
  assertNoEscapingAncestorSymlinks(
    workspaceRootReal,
    resolved.relPath,
    "json-output",
    true
  );
  const targetStat = tryLstat(resolved.absPath);
  if (targetStat) {
    if (targetStat.isSymbolicLink()) {
      throw new Error(
        `Refusing to write json-output to symbolic link: "${resolved.relPath}".`
      );
    }
    if (targetStat.isDirectory()) {
      throw new Error(
        `Invalid json-output path (points to a directory): "${resolved.relPath}".`
      );
    }
    throw new Error(
      `Refusing to overwrite existing file at json-output: "${resolved.relPath}" (exclusive create requires a fresh non-existent .json path).`
    );
  }
  const parentDir = dirname(resolved.absPath);
  mkdirSync(parentDir, { recursive: true });
  const parentReal = realpathSync(parentDir);
  if (!isContainedInWorkspace(workspaceRootReal, parentReal)) {
    throw new Error(
      `Path traversal rejected for json-output parent directory: "${resolved.relPath}".`
    );
  }
  try {
    writeFileSync(
      resolved.absPath,
      `${JSON.stringify(payload, null, 2)}
`,
      { encoding: "utf8", flag: "wx" }
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "EEXIST") {
      throw new Error(
        `Refusing to overwrite existing file at json-output: "${resolved.relPath}" (EEXIST; exclusive create requires a fresh non-existent .json path).`
      );
    }
    throw error;
  }
  return resolved.relPath;
}

// src/summary.ts
var MAX_SUMMARY_ROWS = 200;
function escapeMarkdownCell(value, maxLength = 240) {
  const normalized = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  const clipped = normalized.length > maxLength ? `${normalized.slice(0, maxLength - 1)}\u2026` : normalized;
  return clipped.replace(/\\/g, "\\\\").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\|/g, "\\|").replace(/`/g, "\\`").replace(/\[/g, "\\[").replace(/\]/g, "\\]").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/\*/g, "\\*").replace(/_/g, "\\_").replace(/~/g, "\\~").replace(/#/g, "\\#");
}
function formatPrivacyFlags(file) {
  const flags = [];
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
function formatProvenanceColumn(file) {
  if (file.findings.provenanceSignals.length === 0) {
    return "None";
  }
  return escapeMarkdownCell(file.findings.provenanceSignals.join("; "));
}
function formatAiGeneratorColumn(file) {
  if (file.findings.aiGeneratorSignals.length === 0) {
    return "None";
  }
  return escapeMarkdownCell(file.findings.aiGeneratorSignals.join("; "));
}
function formatStatusCell(file) {
  if (file.violations.length > 0) {
    return escapeMarkdownCell(`${file.status} (FAIL: ${file.violations.join(", ")})`);
  }
  return escapeMarkdownCell(file.status);
}
function hasAnyNotableSignal(file) {
  return file.violations.length > 0 || file.status !== "complete" || file.findings.hasGps || file.findings.hasCameraSerial || file.findings.hasAiPrompt || file.findings.hasC2paCandidate || file.findings.hasAiGeneratorMetadata || file.findings.provenanceSignals.length > 0;
}
function renderStepSummary(ctx) {
  const { audit, policy, maxFiles, skippedSymlinks, truncatedByMaxFiles, reportPath } = ctx;
  const { totals } = audit;
  const lines = [];
  lines.push("## Image Metadata Privacy & AI Provenance Audit");
  lines.push("");
  if (audit.failed) {
    lines.push(
      `**Result:** FAIL \u2014 ${escapeMarkdownCell(audit.failureReasons.join("; "), 400)}`
    );
  } else {
    lines.push("**Result:** PASS \u2014 No configured privacy or container-integrity gates triggered.");
  }
  lines.push("");
  lines.push("| Metric | Count | Policy Mode |");
  lines.push("| --- | ---: | --- |");
  lines.push(`| Scanned images | ${totals.scannedCount} | Max ${maxFiles} files |`);
  lines.push(
    `| EXIF GPS metadata | ${totals.gpsCount} | ${policy.failOnGps ? "Fail on match" : "Inventory only"} |`
  );
  lines.push(
    `| Embedded AI prompt/workflow chunks | ${totals.aiPromptCount} | ${policy.failOnAiPrompt ? "Fail on match" : "Inventory only"} |`
  );
  lines.push(
    `| Camera serial numbers | ${totals.cameraSerialCount} | ${policy.failOnCameraSerial ? "Fail on match" : "Inventory only"} |`
  );
  lines.push(
    `| Structural C2PA/JUMBF candidates | ${totals.c2paCandidateCount} | Inventory only (non-cryptographic) |`
  );
  lines.push(
    `| AI generator metadata signals | ${totals.aiGeneratorCount} | Inventory only |`
  );
  lines.push(
    `| Partial inspections | ${totals.partialCount} | ${policy.failOnPartial ? "Fail on partial" : "Inventory only"} |`
  );
  lines.push(
    `| File read / parse / size errors | ${totals.errorCount} | Fail on error |`
  );
  lines.push("");
  if (truncatedByMaxFiles) {
    lines.push(
      `> **Notice:** Scan stopped at the configured \`max-files\` cap (${maxFiles}). Increase \`max-files\` or narrow \`paths\` to inspect remaining images.`
    );
    lines.push("");
  }
  if (skippedSymlinks > 0) {
    lines.push(
      `> **Security notice:** Safely skipped ${skippedSymlinks} symbolic link(s) without reading target files.`
    );
    lines.push("");
  }
  if (reportPath) {
    lines.push(`**JSON report written to:** ${escapeMarkdownCell(reportPath)}`);
    lines.push("");
  }
  const notable = audit.files.filter((f) => hasAnyNotableSignal(f));
  const clean = audit.files.filter((f) => !hasAnyNotableSignal(f));
  const ordered = [...notable, ...clean];
  if (ordered.length > 0) {
    const displayed = ordered.slice(0, MAX_SUMMARY_ROWS);
    lines.push("### File Inventory");
    lines.push("");
    lines.push(
      "| File | Format | Status | Privacy Flags | Structural Provenance | AI Generator Signals |"
    );
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const file of displayed) {
      lines.push(
        `| ${escapeMarkdownCell(file.file)} | ${escapeMarkdownCell(file.format)} | ${formatStatusCell(file)} | ${formatPrivacyFlags(file)} | ${formatProvenanceColumn(file)} | ${formatAiGeneratorColumn(file)} |`
      );
    }
    if (ordered.length > MAX_SUMMARY_ROWS) {
      lines.push("");
      lines.push(
        `_Showing first ${MAX_SUMMARY_ROWS} of ${ordered.length} inspected files (flagged files prioritized). Enable \`json-output\` for the complete file list._`
      );
    }
    lines.push("");
  } else {
    lines.push("_No matching JPEG, PNG, WebP, AVIF, or HEIC/HEIF image files found in the configured paths._");
    lines.push("");
  }
  lines.push(
    "> **Scope & Non-Cryptographic C2PA Disclaimer:** This action runs 100% locally inside the GitHub Actions runner with zero image uploads and zero network calls. Raw GPS coordinates, serial values, and prompt text are intentionally omitted from logs and summaries. C2PA detection inspects structural container markers only (JPEG APP11 `jumb`/`jumd`, PNG `caBX`, WebP `C2PA`, ISOBMFF `jumb`/`uuid`/`c2pa`) and performs **no cryptographic C2PA signature or trust-chain verification** \u2014 use the official C2PA SDK or `c2patool` when cryptographic validation is required. Hardware cameras (e.g., Leica, Sony, Nikon) also embed C2PA Content Credentials, so C2PA presence is tracked separately from AI-generator signals. No AI probability scoring or invisible-watermark detection (e.g., SynthID) is performed, and an absence of metadata is not proof of origin."
  );
  lines.push("");
  lines.push("---");
  lines.push(
    "<sub>Local zero-upload audit via `metadata-audit-action` (MIT) \xB7 Browser inspector: [remove.dog/tools/metadata-inspector](https://remove.dog/tools/metadata-inspector) \xB7 Platform policy reference: [remove.dog/policy-tracker](https://remove.dog/policy-tracker)</sub>"
  );
  return `${lines.join("\n")}
`;
}

// src/index.ts
var DEFAULT_MAX_FILES = 500;
var MAX_ALLOWED_FILES = 1e5;
var DEFAULT_MAX_FILE_BYTES = 30 * 1024 * 1024;
var MAX_ALLOWED_FILE_BYTES = 512 * 1024 * 1024;
var NON_CRYPTO_DISCLAIMER = "Container inspection only. Zero image uploads and zero network calls. No cryptographic C2PA signature or trust-chain validation (use c2patool), no AI probability scoring, and no invisible-watermark detection (e.g., SynthID).";
function runAction(options) {
  const env = options?.env ?? process.env;
  const log = options?.log ?? ((line) => console.log(line));
  const workspaceRoot = env.GITHUB_WORKSPACE?.trim() || options?.cwd || process.cwd();
  try {
    const rawPaths = readInput("paths", env, ".");
    const paths = parsePathListInput(rawPaths);
    const maxFiles = parsePositiveIntInput(
      "max-files",
      readInput("max-files", env, String(DEFAULT_MAX_FILES)),
      DEFAULT_MAX_FILES,
      1,
      MAX_ALLOWED_FILES
    );
    const maxFileBytes = parsePositiveIntInput(
      "max-file-bytes",
      readInput("max-file-bytes", env, String(DEFAULT_MAX_FILE_BYTES)),
      DEFAULT_MAX_FILE_BYTES,
      1,
      MAX_ALLOWED_FILE_BYTES
    );
    const policy = {
      maxFileBytes,
      failOnGps: parseBooleanInput(
        "fail-on-gps",
        readInput("fail-on-gps", env, "true"),
        true
      ),
      failOnAiPrompt: parseBooleanInput(
        "fail-on-ai-prompt",
        readInput("fail-on-ai-prompt", env, "false"),
        false
      ),
      failOnCameraSerial: parseBooleanInput(
        "fail-on-camera-serial",
        readInput("fail-on-camera-serial", env, "false"),
        false
      ),
      failOnPartial: parseBooleanInput(
        "fail-on-partial",
        readInput("fail-on-partial", env, "false"),
        false
      )
    };
    const shouldWriteSummary = parseBooleanInput(
      "write-summary",
      readInput("write-summary", env, "true"),
      true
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
          failOnPartial: policy.failOnPartial
        },
        discovery: {
          skippedSymlinks: discovery.skippedSymlinks,
          skippedIgnoredDirs: discovery.skippedIgnoredDirs,
          truncatedByMaxFiles: discovery.truncatedByMaxFiles
        },
        totals: audit.totals,
        failed: audit.failed,
        failureReasons: audit.failureReasons,
        files: audit.files
      };
      reportPath = writeSafeWorkspaceJson(
        discovery.workspaceRoot,
        jsonOutputInput,
        reportPayload,
        {
          protectedRelPaths: new Set(discovery.files.map((f) => f.relPath))
        }
      );
    }
    if (discovery.skippedSymlinks > 0) {
      log(
        formatAnnotation(
          "warning",
          `Safely skipped ${discovery.skippedSymlinks} symbolic link(s) without reading targets.`,
          { title: "Metadata Audit" }
        )
      );
    }
    if (discovery.truncatedByMaxFiles) {
      log(
        formatAnnotation(
          "warning",
          `Reached max-files cap (${maxFiles}); remaining images in configured paths were not scanned.`,
          { title: "Metadata Audit" }
        )
      );
    }
    for (const file of audit.files) {
      if (file.violations.length > 0) {
        const detail = file.status === "error" && file.notes.length > 0 ? `${file.violations.join(", ")} (${file.notes[file.notes.length - 1]})` : file.violations.join(", ");
        log(
          formatAnnotation("error", `Metadata audit gate triggered: ${detail}`, {
            file: file.file,
            title: "Metadata Privacy & Integrity Audit"
          })
        );
      }
    }
    const outputs = {
      "scanned-count": String(audit.totals.scannedCount),
      "gps-count": String(audit.totals.gpsCount),
      "ai-prompt-count": String(audit.totals.aiPromptCount),
      "camera-serial-count": String(audit.totals.cameraSerialCount),
      "c2pa-candidate-count": String(audit.totals.c2paCandidateCount),
      "partial-count": String(audit.totals.partialCount),
      failed: audit.failed ? "true" : "false",
      "report-path": reportPath
    };
    writeOutputs(outputs, env);
    const summaryMarkdown = renderStepSummary({
      audit,
      policy,
      maxFiles,
      skippedSymlinks: discovery.skippedSymlinks,
      truncatedByMaxFiles: discovery.truncatedByMaxFiles,
      reportPath
    });
    if (shouldWriteSummary) {
      writeStepSummary(summaryMarkdown, env);
    }
    log(
      `Metadata audit complete: scanned=${audit.totals.scannedCount}, gps=${audit.totals.gpsCount}, aiPrompt=${audit.totals.aiPromptCount}, cameraSerial=${audit.totals.cameraSerialCount}, c2paCandidates=${audit.totals.c2paCandidateCount}, partial=${audit.totals.partialCount}, errors=${audit.totals.errorCount}, failed=${audit.failed}`
    );
    if (audit.failed) {
      log(
        formatAnnotation("error", `Metadata audit failed: ${audit.failureReasons.join("; ")}`, {
          title: "Metadata Privacy & Integrity Audit"
        })
      );
    }
    return {
      exitCode: audit.failed ? 1 : 0,
      outputs,
      audit,
      summaryMarkdown,
      error: audit.failed ? audit.failureReasons.join("; ") : null
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected metadata audit error";
    const fallbackOutputs = {
      "scanned-count": "0",
      "gps-count": "0",
      "ai-prompt-count": "0",
      "camera-serial-count": "0",
      "c2pa-candidate-count": "0",
      "partial-count": "0",
      failed: "true",
      "report-path": ""
    };
    try {
      writeOutputs(fallbackOutputs, env);
    } catch {
    }
    log(formatAnnotation("error", message, { title: "Metadata Audit Error" }));
    return {
      exitCode: 1,
      outputs: fallbackOutputs,
      audit: null,
      summaryMarkdown: null,
      error: message
    };
  }
}
function isMainModule() {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  try {
    const entryUrl = pathToFileURL(realpathSync2(resolve2(argv1))).href;
    const selfUrl = pathToFileURL(realpathSync2(fileURLToPath(import.meta.url))).href;
    return entryUrl === selfUrl;
  } catch {
    return false;
  }
}
if (isMainModule()) {
  const outcome = runAction();
  process.exitCode = outcome.exitCode;
}
export {
  SKIPPED_DIRECTORY_NAMES,
  SUPPORTED_IMAGE_EXTENSIONS,
  analyzeInspectionReport,
  auditFiles,
  crc32,
  detectFormat,
  discoverImageFiles,
  escapeCommandData,
  escapeCommandProperty,
  escapeMarkdownCell,
  formatAnnotation,
  inflateText,
  inspectImage,
  parseBooleanInput,
  parsePathListInput,
  parsePositiveIntInput,
  readInput,
  renderStepSummary,
  resolveSafeWorkspacePath,
  runAction,
  writeOutputs,
  writeSafeWorkspaceJson,
  writeStepSummary
};
