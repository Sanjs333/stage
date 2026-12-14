const batchStageLimits = Object.freeze({
  files: 64,
  archiveEntries: 512,
  totalEntries: 2048,
  archiveBytes: 16 * 1024 * 1024,
  sourceBytes: 4 * 1024 * 1024,
  inputBytes: 32 * 1024 * 1024,
  outputBytes: 32 * 1024 * 1024,
  xmlMarkup: 150000,
});

class batchStageReadError extends Error {}
const BATCH_STAGE_IO_TIMEOUT = 15000;

function batchStageAbort(signal) {
  if (!signal?.aborted) return;
  if (signal.reason instanceof batchStageReadError) throw signal.reason;
  throw new DOMException("已取消批量导入。", "AbortError");
}

// Don't rely on the underlying file/stream promise settling on abort. Some
// file providers can keep an outstanding browser read waiting indefinitely.
async function batchStageWithDeadline(signal, message, run) {
  batchStageAbort(signal);
  batchStageAbort(stageLifetime.signal);
  const controller = new AbortController();
  const child = controller.signal;
  const abortFromParent = () => controller.abort();
  signal?.addEventListener("abort", abortFromParent, { once: true });
  stageLifetime.signal.addEventListener("abort", abortFromParent, { once: true });
  let onAbort;
  const cancelled = new Promise((_, reject) => {
    onAbort = () => {
      try { batchStageAbort(child); } catch (error) { reject(error); }
    };
    child.addEventListener("abort", onAbort, { once: true });
  });
  const timer = setTimeout(() => controller.abort(new batchStageReadError(message)), BATCH_STAGE_IO_TIMEOUT);
  try {
    return await Promise.race([cancelled, Promise.resolve().then(() => {
      batchStageAbort(child);
      return run(child);
    })]);
  } finally {
    clearTimeout(timer);
    child.removeEventListener("abort", onAbort);
    signal?.removeEventListener("abort", abortFromParent);
    stageLifetime.signal.removeEventListener("abort", abortFromParent);
  }
}

function batchStageReadBuffer(file, signal, onBytes) {
  if (typeof FileReader !== "function") return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const onAbort = () => reader.abort();
    const cleanup = () => signal.removeEventListener("abort", onAbort);
    reader.onload = () => { cleanup(); resolve(reader.result); };
    reader.onerror = () => { cleanup(); reject(reader.error); };
    reader.onabort = () => {
      cleanup();
      reject(signal.reason || new DOMException("已取消读取文件。", "AbortError"));
    };
    if (onBytes) reader.onprogress = (event) => {
      if (!signal.aborted && event.lengthComputable) onBytes(event.loaded, event.total);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    try { reader.readAsArrayBuffer(file); }
    catch (error) {
      cleanup();
      // FileReader can accept real Files created in another frame; instanceof
      // Blob would reject them before we could get native read progress.
      if (error?.name === "TypeError" && typeof file.arrayBuffer === "function") resolve(file.arrayBuffer());
      else reject(error);
    }
  });
}

function batchStageByteProgress(report, stage, name) {
  if (!report) return;
  let last = -1;
  return (loaded, total) => {
    if (!(total > 0)) return;
    const percent = Math.min(100, Math.floor(loaded * 100 / total));
    if (percent === last) return;
    last = percent;
    report(stage, name, percent);
  };
}

function batchStageReport(result, name, error, signal) {
  batchStageAbort(signal);
  result.errors.push({
    name,
    message: error instanceof batchStageReadError ? error.message : "无法读取文件，请检查文件是否完整。",
  });
}

// These are display labels, not HTML or paths to open. Render names and text as untrusted data.
function batchStageDisplayName(name) {
  return name.slice(0, 240).replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, "�") +
    (name.length > 240 ? "…" : "");
}

function batchStageFileType(name) {
  return /\.(txt|md|json|docx|zip)$/i.exec(name)?.[1].toLowerCase();
}

function batchStageDecodeText(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" :
    bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    return new TextDecoder(utf16, { fatal: true }).decode(bytes);
  } catch {
    throw new batchStageReadError("无法解码文字，请将文件另存为 UTF-8 后重试。");
  }
}

function batchStageReserveOutput(work, size) {
  if (size > batchStageLimits.outputBytes - work.outputBytes) {
    throw new batchStageReadError("本批次读取及解压的数据超过 32 MiB，请分批导入。");
  }
  work.outputBytes += size;
}

function batchStageCorruptZip() {
  return new batchStageReadError("ZIP 文件或条目损坏，或使用了不支持的 ZIP 结构。");
}

// Index the ZIP32 central directory before touching any compressed data. In
// particular, bit 3 permits zero sizes in local headers (streamed archives).
function batchStageZipIndex(bytes, work) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  let end = bytes.length - 22;
  const searchStart = Math.max(0, end - 0xffff);
  while (end >= searchStart && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
  if (end < searchStart) throw batchStageCorruptZip();

  const count = u16(end + 10);
  const size = u32(end + 12);
  const start = u32(end + 16);
  if (count === 0xffff || size === 0xffffffff || start === 0xffffffff ||
      (end >= 20 && u32(end - 20) === 0x07064b50 && start + size !== end)) {
    throw new batchStageReadError("暂不支持 ZIP64，请重新打包为普通 ZIP。");
  }
  if (u16(end + 4) !== 0 || u16(end + 6) !== 0 || u16(end + 8) !== count) {
    throw new batchStageReadError("暂不支持分卷 ZIP，请重新打包为单个 ZIP。");
  }
  if (count > batchStageLimits.archiveEntries || count > batchStageLimits.totalEntries - work.entries) {
    throw new batchStageReadError("压缩包条目过多：每包最多 512 项，每批最多 2048 项。");
  }
  if (start + size !== end || size < count * 46) throw batchStageCorruptZip();
  work.entries += count;

  const entries = [];
  let pos = start;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) throw batchStageCorruptZip();
    const nameStart = pos + 46;
    const nameEnd = nameStart + u16(pos + 28);
    const next = nameEnd + u16(pos + 30) + u16(pos + 32);
    if (nameEnd === nameStart || next > end) throw batchStageCorruptZip();
    const attributes = u32(pos + 38);
    const creator = bytes[pos + 5];
    const mode = (creator === 3 || creator === 19) ? (attributes >>> 16) & 0xf000 : 0;
    const entry = {
      rawName: bytes.subarray(nameStart, nameEnd),
      flags: u16(pos + 8),
      method: u16(pos + 10),
      crc: u32(pos + 16),
      packed: u32(pos + 20),
      size: u32(pos + 24),
      disk: u16(pos + 34),
      offset: u32(pos + 42),
      directory: !!(attributes & 0x10) || mode === 0x4000,
      nonRegular: mode !== 0 && mode !== 0x8000,
    };
    if (entry.offset === 0xffffffff) throw new batchStageReadError("暂不支持 ZIP64，请重新打包为普通 ZIP。");
    entries.push(entry);
    pos = next;
  }
  if (pos !== end) throw batchStageCorruptZip();

  // Physical order can differ from display/central directory order. Bound
  // each payload by the next header to prevent aliased or overlapping data.
  let boundary = start;
  for (const entry of entries.slice().sort((a, b) => b.offset - a.offset)) {
    if (entry.offset + 30 > boundary) throw batchStageCorruptZip();
    entry.boundary = boundary;
    boundary = entry.offset;
  }
  return { bytes, entries, u16, u32 };
}

const batchStageCp437 =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»" +
  "░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀" +
  "αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";

function batchStageZipName(entry) {
  try {
    // Some writers omit the UTF-8 flag even when names are UTF-8. Keep a
    // CP437 fallback for legacy ZIPs instead of treating names as text files.
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(entry.rawName);
  } catch {
    if (entry.flags & 0x800) throw new batchStageReadError("ZIP 条目的文件名不是有效的 UTF-8。");
    let name = "";
    for (const byte of entry.rawName) name += byte < 128 ? String.fromCharCode(byte) : batchStageCp437[byte - 128];
    return name;
  }
}

function batchStageZipVisible(path) {
  const parts = path.split("/");
  return parts[0] !== "__MACOSX" && !parts[parts.length - 1].startsWith("._");
}

function batchStageZipSafePath(path) {
  return !/[\\\u0000-\u001f\u007f]/.test(path) && !/^[a-z]:/i.test(path) &&
    !path.split("/").some((part) => !part || part === "." || part === "..");
}

let batchStageCrcTable;
function batchStageCrc32(bytes) {
  if (!batchStageCrcTable) {
    batchStageCrcTable = Uint32Array.from({ length: 256 }, (_, value) => {
      for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
      return value;
    });
  }
  const table = batchStageCrcTable;
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function batchStageInflate(packed, size, work, signal, onBytes) {
  let stream;
  try {
    stream = new DecompressionStream("deflate-raw");
  } catch {
    throw new batchStageReadError("当前浏览器不支持 Deflate 解压，请更新浏览器，或将 ZIP 解压、DOCX 另存为 TXT 后重新导入。");
  }
  const quantum = Math.min(4096, Math.max(64, Math.ceil(size / 1024)));
  let pos = 0;
  const input = new ReadableStream({
    pull(controller) {
      // Small writes bound the amount native inflate can produce before we
      // get a chance to check the output length, even if metadata lies.
      const next = Math.min(packed.length, pos + quantum);
      if (pos < next) controller.enqueue(packed.subarray(pos, next));
      pos = next;
      if (pos === packed.length) controller.close();
    },
  });
  const reader = input.pipeThrough(stream, { signal }).getReader();
  const bytes = new Uint8Array(size);
  let written = 0;
  let done = false;
  let cancelling = false;
  function cancelReader() {
    if (done || cancelling) return;
    cancelling = true;
    void reader.cancel().catch(() => {});
  }
  signal?.addEventListener("abort", cancelReader, { once: true });
  try {
    for (;;) {
      const chunk = await reader.read();
      batchStageAbort(signal);
      if (chunk.done) {
        done = true;
        break;
      }
      if (chunk.value.byteLength > size - written) throw batchStageCorruptZip();
      bytes.set(chunk.value, written);
      written += chunk.value.byteLength;
      onBytes?.(written, size);
    }
    if (written !== size) throw batchStageCorruptZip();
    return bytes;
  } catch {
    batchStageAbort(signal);
    // The decoder may have produced more than a lying ZIP declared before
    // cancellation. Budget a worst-case extra write for subsequent entries.
    work.outputBytes += (quantum + 16) * 2048;
    throw batchStageCorruptZip();
  } finally {
    signal?.removeEventListener("abort", cancelReader);
    cancelReader();
    reader.releaseLock();
  }
}

async function batchStageZipRead(zip, entry, limit, work, signal, onBytes) {
  batchStageAbort(signal);
  const { bytes, u16, u32 } = zip;
  const { offset, boundary, flags, method, crc, packed, size, rawName } = entry;
  if (entry.nonRegular) throw new batchStageReadError("ZIP 条目不是普通文件。");
  if (entry.disk === 0xffff || packed === 0xffffffff || size === 0xffffffff) {
    throw new batchStageReadError("暂不支持 ZIP64，请重新打包为普通 ZIP。");
  }
  if (entry.disk !== 0) throw new batchStageReadError("暂不支持分卷 ZIP。");
  if (flags & 0x2041) throw new batchStageReadError("不能读取加密 ZIP 条目，请先解密再导入。");
  if (flags & ~(method === 8 ? 0x080e : 0x0808) || (method !== 0 && method !== 8)) {
    throw new batchStageReadError("ZIP 条目使用了不支持的压缩方式，请解压后单独导入。");
  }
  if (size > limit) throw new batchStageReadError(`ZIP 条目解压后超过 ${limit / (1024 * 1024)} MiB。`);
  if (method === 0 && size !== packed) throw batchStageCorruptZip();
  if (u32(offset) !== 0x04034b50 || u16(offset + 6) !== flags || u16(offset + 8) !== method ||
      u16(offset + 26) !== rawName.length) throw batchStageCorruptZip();
  const start = offset + 30 + rawName.length + u16(offset + 28);
  const end = start + packed;
  if (end > boundary || rawName.some((byte, i) => bytes[offset + 30 + i] !== byte)) throw batchStageCorruptZip();
  const localCrc = u32(offset + 14);
  const localPacked = u32(offset + 18);
  const localSize = u32(offset + 22);
  if (localPacked === 0xffffffff || localSize === 0xffffffff) {
    throw new batchStageReadError("暂不支持 ZIP64，请重新打包为普通 ZIP。");
  }
  if (flags & 8) {
    const matchesDescriptor = (pos) => pos + 12 <= boundary &&
      u32(pos) === crc && u32(pos + 4) === packed && u32(pos + 8) === size;
    if ((localCrc !== 0 && localCrc !== crc) || (localPacked !== 0 && localPacked !== packed) ||
        (localSize !== 0 && localSize !== size) ||
        (!matchesDescriptor(end) && !(end + 16 <= boundary && u32(end) === 0x08074b50 && matchesDescriptor(end + 4)))) {
      throw batchStageCorruptZip();
    }
  } else if (localCrc !== crc || localPacked !== packed || localSize !== size) {
    throw batchStageCorruptZip();
  }
  batchStageReserveOutput(work, size);
  const payload = bytes.subarray(start, end);
  const decoded = method === 0 ? payload : await batchStageWithDeadline(signal,
    "解压超时。若是 DOCX，请另存一份或导出为 TXT 后重试。",
    (child) => batchStageInflate(payload, size, work, child, onBytes));
  batchStageAbort(signal);
  if (batchStageCrc32(decoded) !== crc) throw batchStageCorruptZip();
  return decoded;
}

const batchStageWordNamespaces = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
]);
const batchStageDocxSkip = new Set(["del", "moveFrom", "drawing", "pict", "object", "txbxContent", "pPr", "rPr", "sectPr"]);
const batchStageActiveXmlNamespaces = new Set([
  "http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/svg", "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/1999/XSL/Transform", "http://www.w3.org/2001/XInclude",
]);

function batchStageDocxText(xml) {
  if (typeof DOMParser !== "function") throw new batchStageReadError("当前环境无法读取 DOCX，请将文档另存为 TXT。");
  // Only parse inert XML: no DTD/entity definitions, stylesheet processing
  // instructions, or namespaces with active browser elements. No XML nodes
  // are inserted into the live UI; relationship targets are never opened.
  const declarationLength = /^<\?xml\s[^?]*\?>/.exec(xml)?.[0].length ?? 0;
  if (/<!(?:DOCTYPE|ENTITY)\b/i.test(xml) || xml.includes("<?", declarationLength)) {
    throw new batchStageReadError("DOCX 正文包含不支持的 XML 声明或处理指令。");
  }
  for (const [, , uri] of xml.matchAll(/(?:^|[ \t\r\n])xmlns(?::[^:\s=<>"']+)?[ \t\r\n]*=[ \t\r\n]*(["'])([^<>"']*)\1/g)) {
    if (uri.includes("&") || batchStageActiveXmlNamespaces.has(uri.trim())) {
      throw new batchStageReadError("DOCX 正文包含不支持的 XML 命名空间。");
    }
  }
  let markup = 0;
  for (let pos = xml.indexOf("<"); pos !== -1; pos = xml.indexOf("<", pos + 1)) {
    if (++markup > batchStageLimits.xmlMarkup) throw new batchStageReadError("DOCX 正文结构过于复杂，请另存为 TXT。");
  }
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const root = doc.documentElement;
  const ns = root?.namespaceURI;
  if (!batchStageWordNamespaces.has(ns) || root.localName !== "document" ||
      doc.getElementsByTagNameNS("*", "parsererror").length) {
    throw new batchStageReadError("DOCX 正文 XML 无效。");
  }
  const body = Array.from(root.children).find((node) => node.namespaceURI === ns && node.localName === "body");
  if (!body) throw new batchStageReadError("DOCX 缺少正文。");

  // Flatten body paragraphs in document order (including tables), preserving
  // empty paragraphs, tabs and explicit breaks. Formatting, lists, drawings,
  // headers/footers and other story parts are not imported.
  const paragraphs = [];
  let pieces = null;
  let paragraph = null;
  let node = body.firstElementChild;
  while (node && node !== body) {
    const part = node.localName;
    const skip = node.namespaceURI !== ns || batchStageDocxSkip.has(part);
    if (!skip) {
      if (part === "p" && !paragraph) {
        paragraph = node;
        pieces = [];
      } else if (pieces) {
        if (part === "t" && !node.firstElementChild) pieces.push(node.textContent);
        else if (part === "tab") pieces.push("\t");
        else if (part === "cr" || part === "br") pieces.push("\n");
      }
      if (node.firstElementChild) {
        node = node.firstElementChild;
        continue;
      }
    }
    while (node !== body) {
      if (node === paragraph) {
        paragraphs.push(pieces.join(""));
        paragraph = pieces = null;
      }
      if (node.nextElementSibling) {
        node = node.nextElementSibling;
        break;
      }
      node = node.parentElement;
    }
  }
  return paragraphs.join("\n");
}

async function batchStageReadDocx(bytes, work, signal, name, report) {
  report?.("docx", name);
  const zip = batchStageZipIndex(bytes, work);
  const mainPath = "word/document.xml";
  const main = zip.entries.filter((entry) => entry.rawName.length === mainPath.length && !entry.directory &&
    entry.rawName.every((byte, i) => byte === mainPath.charCodeAt(i)));
  if (main.length !== 1) throw new batchStageReadError("DOCX 缺少正文文档，或包含多份同名正文。");
  const part = await batchStageZipRead(zip, main[0], batchStageLimits.sourceBytes, work, signal,
    batchStageByteProgress(report, "docx", name));
  if (report) {
    report("docx-text", name);
    // Give the browser a chance to show the new phase and handle cancellation
    // before synchronous XML parsing.
    await new Promise((resolve) => setTimeout(resolve, 0));
    batchStageAbort(signal);
  }
  return batchStageDocxText(batchStageDecodeText(part));
}

async function batchStageSource(name, type, bytes, work, signal, report) {
  const text = type === "docx" ? await batchStageReadDocx(bytes, work, signal, name, report) : batchStageDecodeText(bytes);
  batchStageAbort(signal);
  if (type === "json") {
    try {
      JSON.parse(text);
    } catch {
      throw new batchStageReadError("JSON 格式无效，请检查文件内容。");
    }
  }
  return { name, kind: type === "json" ? "json" : "text", text };
}

async function batchStageReadArchive(bytes, archiveName, result, work, signal, report) {
  report?.("zip", batchStageDisplayName(archiveName));
  const zip = batchStageZipIndex(bytes, work);
  let hadCandidate = false;
  for (const entry of zip.entries) {
    batchStageAbort(signal);
    if (entry.directory || entry.rawName[entry.rawName.length - 1] === 47) continue;
    let name = batchStageDisplayName(`${archiveName}/（无法识别的条目）`);
    try {
      const path = batchStageZipName(entry);
      const type = batchStageFileType(path);
      if (!type || !batchStageZipVisible(path)) continue;
      hadCandidate = true;
      name = batchStageDisplayName(`${archiveName}/${path}`);
      if (!batchStageZipSafePath(path)) throw new batchStageReadError("ZIP 条目的路径不安全，已跳过。");
      if (type === "zip") throw new batchStageReadError("不支持嵌套 ZIP，请先解压内层压缩包。");
      const limit = type === "docx" ? batchStageLimits.archiveBytes : batchStageLimits.sourceBytes;
      report?.("zip", name);
      const payload = await batchStageZipRead(zip, entry, limit, work, signal, batchStageByteProgress(report, "zip", name));
      result.sources.push(await batchStageSource(name, type, payload, work, signal, report));
    } catch (error) {
      hadCandidate = true;
      batchStageReport(result, name, error, signal);
    }
  }
  if (!hadCandidate) throw new batchStageReadError("ZIP 中没有可导入的 TXT、MD、JSON 或 DOCX 文件。");
}

/**
 * Read iterable File inputs in selection order and ZIP entries in central
 * directory order. Individual errors are returned; AbortSignal aborts the
 * whole operation with AbortError (no partial result is returned).
 */
async function readBatchStageFiles(files, options) {
  const signal = options?.signal;
  batchStageAbort(signal);
  const result = { sources: [], errors: [] };
  const total = Number.isSafeInteger(files?.length) ? Math.min(files.length, batchStageLimits.files) : undefined;
  const work = { inputBytes: 0, outputBytes: 0, entries: 0 };
  let count = 0;
  for (const file of files ?? []) {
    batchStageAbort(signal);
    if (++count > batchStageLimits.files) {
      result.errors.push({ name: "批量导入", message: "每批最多选择 64 个文件，剩余文件未读取。" });
      break;
    }
    const rawName = typeof file?.name === "string" ? file.name : "";
    const name = batchStageDisplayName(rawName || "未命名文件");
    const type = batchStageFileType(rawName);
    try {
      if (!type) throw new batchStageReadError("不支持此格式，仅可导入 TXT、MD、JSON、DOCX 或 ZIP。");
      const limit = type === "zip" || type === "docx" ? batchStageLimits.archiveBytes : batchStageLimits.sourceBytes;
      const size = file.size;
      if (!Number.isSafeInteger(size) || size < 0) throw new batchStageReadError("无法确定文件大小。");
      if (size > limit) throw new batchStageReadError(`单个文件不能超过 ${limit / (1024 * 1024)} MiB。`);
      if (size > batchStageLimits.inputBytes - work.inputBytes) {
        throw new batchStageReadError("本批次读取的文件超过 32 MiB，请分批导入。");
      }
      work.inputBytes += size;
      if (type !== "zip" && type !== "docx") batchStageReserveOutput(work, size);
      const index = count;
      const report = options?.onProgress ? (stage, sourceName, percent) => {
        options.onProgress({ stage, name: sourceName, index, total, ...(percent === undefined ? {} : { percent }) });
      } : undefined;
      report?.("read", name);
      const buffer = await batchStageWithDeadline(signal,
        "读取文件超时，请先保存到本机，再重新选择文件。",
        (child) => batchStageReadBuffer(file, child, batchStageByteProgress(report, "read", name)));
      batchStageAbort(signal);
      const bytes = new Uint8Array(buffer);
      if (bytes.byteLength !== size) throw new batchStageReadError("文件长度与预期不符，请重新选择文件。");
      if (type === "zip") await batchStageReadArchive(bytes, rawName, result, work, signal, report);
      else result.sources.push(await batchStageSource(name, type, bytes, work, signal, report));
    } catch (error) {
      batchStageReport(result, name, error, signal);
    }
  }
  batchStageAbort(signal);
  return result;
}
