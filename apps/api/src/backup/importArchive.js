import fs from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { entries } from "tar";
import { verifyBackup, schemaHash } from "./backup.js";
import { importDiskSpace } from "./importFiles.js";
import AppError from "../utils/appError.js";

export function safeImportPath(value) {
    return typeof value === "string" && value.length > 0 && value.length < 1024
        && !/[\\:<>"|?*\x00-\x1f]/.test(value)
        && value.split("/").every((part) => part && part !== "." && part !== ".." && !/[. ]$/.test(part)
            && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}

// Read entries ourselves: no archive-supplied paths, links, permissions or owners
// are ever handed to a filesystem extractor. Each file is streamed with wx.
export async function extractImportArchive({ archive, directory, apiRoot, maxBytes }) {
    await fs.mkdir(directory, { mode: 0o700 });
    const input = createReadStream(archive);
    const seen = new Set();
    let total = 0;
    let count = 0;
    try {
        for await (const entry of entries(input, { platform: "posix", strict: true, maxMetaEntrySize: 64 * 1024, maxDecompressionRatio: 100 })) {
            const name = entry.type === "Directory" ? entry.path.replace(/\/$/, "") : entry.path;
            if (!safeImportPath(name) || name.split("/").length > 16 || !["File", "Directory"].includes(entry.type)
                || !(name === "bundle" || name === "bundle/uploads" || name.startsWith("bundle/uploads/")
                    || name === "bundle/manifest.json" || name === "bundle/database.archive.gz")) {
                throw new AppError("File tar có đường dẫn, liên kết hoặc loại tệp không được hỗ trợ.", 400);
            }
            const key = name.toLowerCase();
            if (seen.has(key) || ++count > 200_000) throw new AppError("File tar có đường dẫn trùng hoặc quá nhiều tệp.", 400);
            seen.add(key);
            if (!Number.isSafeInteger(entry.size) || entry.size < 0 || (entry.type === "Directory" && entry.size !== 0)) throw new AppError("Kích thước trong file tar không hợp lệ.", 400);
            total += entry.size;
            if (total > maxBytes || (name.endsWith("/manifest.json") && entry.size > 64 * 1024 ** 2)) throw new AppError("Dữ liệu giải nén vượt giới hạn cho phép.", 400);
            const output = path.join(directory, ...name.split("/"));
            if (entry.type === "Directory") await fs.mkdir(output, { recursive: true, mode: 0o700 });
            else {
                // Check the declared uncompressed size, not the compressed tar
                // size, before writing a large entry (including gzip archives).
                await importDiskSpace(directory, entry.size);
                await fs.mkdir(path.dirname(output), { recursive: true, mode: 0o700 });
                await pipeline(Readable.fromWeb(entry.body), createWriteStream(output, { flags: "wx", mode: 0o600 }));
                if ((await fs.stat(output)).size !== entry.size) throw new AppError("File tar bị cắt hoặc chưa đầy đủ.", 400);
            }
        }
        const bundle = path.join(directory, "bundle");
        const manifest = await verifyBackup(bundle);
        if (manifest.schemaSha256 !== await schemaHash(apiRoot)) throw new AppError("Phiên bản dữ liệu khác mã nguồn hiện tại. Hãy dùng cùng phiên bản ở hai máy.", 400);
        return { bundle, manifest, extractedBytes: total };
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Không đọc được bản sao lưu: tar không hợp lệ, bị hỏng hoặc kiểm tra SHA-256 không khớp.", 400);
    } finally { input.destroy(); }
}
