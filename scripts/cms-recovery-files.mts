/** Streams to fixed private filenames. Never uses tar extraction or HTTP. */
import { createHash } from "node:crypto";
import { open, mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { Parser, type EntryData, type ParseEvent } from "tar";
import { privateInput, readPrivateBytes, newPrivateDirectory, writePrivateBytes } from "./private-operation-files.mts";
import { digest, recoveryPlan, RECOVERY_LIMITS, safeArchiveEntry, type RecoveryAsset } from "./cms-recovery-plan.mts";

type Source = AsyncIterable<Uint8Array>;
export async function* boundedRecoverySource(input: Awaited<ReturnType<typeof privateInput>>): AsyncGenerator<Buffer> {
  if (input.before.size === 0) throw new Error("EMPTY_RECOVERY_INPUT");
  let read = 0;
  // Bind the stream's end to the opened file's original size. A growing file
  // cannot extend hashing/parsing work beyond the admitted byte bound.
  for await (const chunk of input.handle.createReadStream({ autoClose: false, start: 0, end: input.before.size - 1 })) {
    read += chunk.length; yield chunk;
  }
  if (read !== input.before.size) throw new Error("RECOVERY_INPUT_TRUNCATED");
}
async function hashInput(filename: string, maximum: number): Promise<string> {
  const input = await privateInput(filename, maximum), hash = createHash("sha256");
  try {
    for await (const chunk of boundedRecoverySource(input)) hash.update(chunk);
    await input.unchanged(); return hash.digest("hex");
  } finally { await input.handle.close(); }
}
const RECOVERY_RATIO = 200;
/**
 * The tar bytes of one archive. Plain input passes through. Gzip input is inflated here, not inside
 * the tar reader, because that reader stops at the end-of-archive marker and cancels decompression:
 * it would accept a gzip file with a missing or corrupt trailer. Here a truncated or corrupt stream
 * and an expansion over RECOVERY_RATIO are errors, and the caller reads to the end.
 */
async function* tarBytes(source: Source): AsyncGenerator<Uint8Array> {
  const iterator = source[Symbol.asyncIterator](), head: Uint8Array[] = []; let headLength = 0, exhausted = false;
  try {
    while (headLength < 2 && !exhausted) {
      const next = await iterator.next();
      if (next.done) exhausted = true; else { head.push(next.value); headLength += next.value.length; }
    }
    const chunks = (async function* () {
      yield* head;
      while (!exhausted) { const next = await iterator.next(); if (next.done) return; yield next.value; }
    })();
    const prefix = Buffer.concat(head).subarray(0, 2);
    if (!(prefix.length === 2 && prefix[0] === 0x1f && prefix[1] === 0x8b)) { yield* chunks; return; }
    let compressed = 0, inflated = 0;
    const counted = (async function* () { for await (const chunk of chunks) { compressed += chunk.length; yield chunk; } })();
    const input = Readable.from(counted, { objectMode: false }), gunzip = createGunzip();
    input.on("error", error => gunzip.destroy(error)); input.pipe(gunzip);
    try {
      for await (const chunk of gunzip) {
        inflated += chunk.length; if (inflated > Math.max(compressed, 1) * RECOVERY_RATIO) throw new Error("DECOMPRESSION_RATIO");
        yield chunk;
      }
    } finally { input.destroy(); gunzip.destroy(); }
  } finally { await iterator.return?.(); }
}
type Body = () => AsyncGenerator<Uint8Array>;
/**
 * Pull-based tar reader. It reads the whole input, including past the end-of-archive marker and the
 * gzip trailer, so a completed parse has seen every byte. Entry types the parser ignores, a cut-off
 * body and any parser warning (strict) reject the archive, and error text never echoes paths.
 */
async function parseArchive(source: Source, visit: (entry: EntryData, body: Body) => Promise<void>): Promise<void> {
  const seen = new Set<string>(), bytes = tarBytes(source), parser = new Parser({ strict: true, maxMetaEntrySize: 64 * 1024 });
  let entryBytes = 0, tarTotal = 0, inputEnded = false;
  const pull = async (): Promise<ParseEvent> => {
    for (;;) {
      const event = parser.next(); if (event) return event;
      if (inputEnded) throw new Error("INCOMPLETE_ARCHIVE");
      const next = await bytes.next();
      if (next.done) { inputEnded = true; parser.end(); continue; }
      tarTotal += next.value.length; if (tarTotal > RECOVERY_LIMITS.totalBytes) throw new Error("ARCHIVE_TOTAL_LIMIT");
      parser.push(next.value);
    }
  };
  try {
    for (;;) {
      const event = await pull();
      if (event.type === "end") break;
      if (event.type !== "entry") throw new Error("UNEXPECTED_EVENT");
      const entry = event.entry; let used = false, finished = false;
      if (entry.ignore) throw new Error("UNSUPPORTED_ARCHIVE_ENTRY");
      safeArchiveEntry(entry.path, entry.type, entry.size, seen);
      entryBytes += entry.size; if (entryBytes > RECOVERY_LIMITS.totalBytes) throw new Error("ARCHIVE_TOTAL_LIMIT");
      const next = async (): Promise<Uint8Array | undefined> => {
        const part = await pull();
        if (part.type === "body") return part.data;
        if (part.type === "entryEnd") { finished = true; return undefined; }
        throw new Error("UNEXPECTED_EVENT");
      };
      await visit(entry, async function* () {
        if (used) throw new Error("BODY_ALREADY_READ"); used = true;
        for (let data = await next(); data; data = await next()) yield data;
      });
      while (!finished) await next(); // an entry nobody read, or read in part, is skipped
    }
    for await (const chunk of bytes) { tarTotal += chunk.length; if (tarTotal > RECOVERY_LIMITS.totalBytes) throw new Error("ARCHIVE_TOTAL_LIMIT"); }
  } catch { throw new Error("ARCHIVE_REJECTED"); }
  finally { await bytes.return(undefined); }
}
async function consume(entry: EntryData, body: Body, maximum: number): Promise<void> {
  if (entry.size > maximum) throw new Error("METADATA_LIMIT");
  let size = 0; for await (const chunk of body()) { size += chunk.length; if (size > maximum) throw new Error("METADATA_LIMIT"); }
  if (size !== entry.size) throw new Error("TRUNCATED_ENTRY");
}
async function restoreAsset(source: Source, asset: RecoveryAsset, folder: string, expectedSha256?: string) {
  const handle = await open(path.join(folder, asset.id), "wx", 0o600), sha1 = createHash("sha1"), sha256 = createHash("sha256"); let size = 0;
  try {
    for await (const chunk of source) {
      size += chunk.length; if (size > asset.bytes) throw new Error("ASSET_SIZE_MISMATCH");
      sha1.update(chunk); sha256.update(chunk);
      // FileHandle.write may write fewer bytes than requested.
      let offset = 0; while (offset < chunk.length) { const written = await handle.write(chunk, offset, chunk.length - offset); if (!written.bytesWritten) throw new Error("OUTPUT_WRITE_FAILED"); offset += written.bytesWritten; }
    }
    const actualSha256 = sha256.digest("hex");
    if (size !== asset.bytes || sha1.digest("hex") !== asset.sha1 || (expectedSha256 !== undefined && actualSha256 !== expectedSha256)) throw new Error("ASSET_BYTES_MISMATCH");
    await handle.sync();
    return { assetId: asset.id, bytes: size, sha256: actualSha256 };
  } finally { await handle.close(); }
}
export async function rehearseRecovery(options: { manifest: string; snapshot: string; snapshotSha256: string; out: string }) {
  if (!digest(options.snapshotSha256, 64)) throw new Error("INVALID_SNAPSHOT_DIGEST");
  const [manifestBytes, snapshot] = await Promise.all([readPrivateBytes(options.manifest, RECOVERY_LIMITS.metadataBytes), readPrivateBytes(options.snapshot, RECOVERY_LIMITS.metadataBytes)]);
  if (createHash("sha256").update(snapshot).digest("hex") !== options.snapshotSha256) throw new Error("SNAPSHOT_DIGEST_MISMATCH");
  const plan = recoveryPlan(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes)), snapshot);
  if (await hashInput(plan.archivePath, RECOVERY_LIMITS.totalBytes) !== plan.archiveSha256) throw new Error("ARCHIVE_DIGEST_MISMATCH");
  const folder = await newPrivateDirectory(options.out), objects = path.join(folder, "objects"); await mkdir(objects, { mode: 0o700 });
  await writePrivateBytes(folder, "raw-documents.ndjson", snapshot);
  const byMember = new Map(plan.assets.map(a => [a.member, a])), restored = new Map<string, { assetId: string; bytes: number; sha256: string }>();
  const additionIds = new Set(plan.additions.map(a => a.assetId)); let root: string | undefined, nested = false, officialData = false, officialManifest = false;
  const official = async (entry: EntryData, body: Body) => {
    const parts = entry.path.replace(/\/$/, "").split("/");
    root ??= parts[0]; if (parts[0] !== root) throw new Error("MULTIPLE_EXPORT_ROOTS");
    const member = parts.slice(1).join("/");
    if (entry.type === "Directory") { if (!["", "images", "files"].includes(member)) throw new Error("UNEXPECTED_DIRECTORY"); await consume(entry, body, 0); return; }
    if (member === "data.ndjson" || member === "assets.json") {
      if (member === "data.ndjson") officialData = true; else officialManifest = true;
      await consume(entry, body, RECOVERY_LIMITS.metadataBytes); return;
    }
    const asset = byMember.get(member);
    if (!asset || entry.size !== asset.bytes || restored.has(asset.id) || additionIds.has(asset.id)) throw new Error("UNEXPECTED_OR_DUPLICATE_ASSET");
    restored.set(asset.id, await restoreAsset(body(), asset, objects));
  };
  const archive = await privateInput(plan.archivePath, RECOVERY_LIMITS.totalBytes), archiveHash = createHash("sha256");
  async function* archiveSource() {
    for await (const chunk of boundedRecoverySource(archive)) { archiveHash.update(chunk); yield chunk; }
  }
  try {
    await parseArchive(archiveSource(), async (entry, body) => {
      if (entry.path === "sanity-export.tar.gz") {
        if (nested || root || entry.type !== "File") throw new Error("INVALID_WRAPPED_EXPORT"); nested = true;
        await parseArchive(body(), official);
      } else if (["raw-documents.ndjson", "manifest-before.json", "manifest-after.json", "dataset-metadata.json", "capture.json", "asset-byte-proof.json", "verification.json", "RECOVERY.md", "bundle-members.json"].includes(entry.path)) {
        if (!nested || entry.type !== "File") throw new Error("INVALID_WRAPPED_METADATA"); await consume(entry, body, RECOVERY_LIMITS.metadataBytes);
      } else { if (nested) throw new Error("UNEXPECTED_WRAPPED_ENTRY"); await official(entry, body); }
    });
    await archive.unchanged();
    if (archiveHash.digest("hex") !== plan.archiveSha256 || !officialData || !officialManifest) throw new Error("ARCHIVE_CHANGED_OR_INCOMPLETE");
  } finally { await archive.handle.close(); }
  for (const addition of plan.additions) {
    const asset = plan.assets.find(a => a.id === addition.assetId)!;
    const source = await privateInput(addition.path, RECOVERY_LIMITS.assetBytes);
    try { restored.set(asset.id, await restoreAsset(boundedRecoverySource(source), asset, objects, addition.sha256)); await source.unchanged(); }
    finally { await source.handle.close(); }
  }
  if (restored.size !== plan.assets.length) throw new Error("MISSING_ASSETS");
  // Read the newly written bytes back from disk before recording success.
  for (const asset of restored.values()) if (await hashInput(path.join(objects, asset.assetId), RECOVERY_LIMITS.assetBytes) !== asset.sha256) throw new Error("RECOVERED_ASSET_READBACK_MISMATCH");
  if (await hashInput(path.join(folder, "raw-documents.ndjson"), RECOVERY_LIMITS.metadataBytes) !== options.snapshotSha256) throw new Error("RECOVERED_SNAPSHOT_READBACK_MISMATCH");
  const receipt = { version: 1, completedAt: new Date().toISOString(), archiveSha256: plan.archiveSha256, snapshotSha256: options.snapshotSha256,
    manifestSha256: createHash("sha256").update(manifestBytes).digest("hex"), documentCount: plan.documentCount, assetCount: restored.size,
    assetBytes: plan.assets.reduce((n, a) => n + a.bytes, 0), additions: plan.additions.length, assets: [...restored.values()].sort((a, b) => a.assetId.localeCompare(b.assetId)),
    localBytesRecoveredAndReadBack: true, providerRestorePerformed: false, snapshotCompletenessVerified: false, cmsMutated: false, launchAccepted: false };
  await writePrivateBytes(folder, "receipt.json", JSON.stringify(receipt, null, 2) + "\n");
  return receipt;
}
