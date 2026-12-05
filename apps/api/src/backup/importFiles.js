import fs from "node:fs/promises";
import { createReadStream, createWriteStream, constants } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { isWithin } from "./backup.js";
import AppError from "../utils/appError.js";

export const IMPORT_CHUNK_BYTES = 8 * 1024 ** 2;
export const DEFAULT_IMPORT_BYTES = 20 * 1024 ** 3;
export const IMPORT_ID = /^[a-f0-9]{24}$/;

export async function atomicJson(file, data) {
    const handle = await fs.open(`${file}.tmp`, "w", 0o600);
    try { await handle.writeFile(JSON.stringify(data)); await handle.sync(); } finally { await handle.close(); }
    await fs.rename(`${file}.tmp`, file);
}

export async function removeImportTree(root, directory) {
    const canonicalRoot = await fs.realpath(root);
    const canonical = await fs.realpath(directory).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
    if (canonical === null) return;
    if (canonical === canonicalRoot || !isWithin(canonicalRoot, canonical) || (await fs.lstat(directory)).isSymbolicLink()) throw new Error("Unsafe import directory");
    await fs.rm(directory, { recursive: true, force: false });
}

export async function importDiskSpace(directory, bytes) {
    const disk = await fs.statfs(directory);
    if (disk.bavail * disk.bsize < bytes + 512 * 1024 ** 2) throw new AppError("Ổ đĩa không đủ chỗ để tải và khôi phục dữ liệu. Hãy giải phóng hoặc bổ sung dung lượng.", 400);
}

export async function writeImportChunk(directory, job, index, buffer) {
    if (!Number.isSafeInteger(index) || index < 0 || index >= job.totalChunks || !Buffer.isBuffer(buffer)
        || buffer.length !== Math.min(IMPORT_CHUNK_BYTES, job.size - index * IMPORT_CHUNK_BYTES)) throw new AppError("Phần tải lên có số thứ tự hoặc dung lượng không hợp lệ.", 400);
    const file = path.join(directory, `chunk-${index}`);
    const previous = await fs.readFile(file).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
    if (previous) {
        if (!previous.equals(buffer)) throw new AppError("Phần đã tải có nội dung khác. Hãy hủy phiên và chọn lại đúng file.", 409);
        return;
    }
    const partial = `${file}.${randomBytes(6).toString("hex")}.part`;
    await fs.writeFile(partial, buffer, { flag: "wx", mode: 0o600 });
    await fs.rename(partial, file);
}

export async function verifyImportChunks(directory, job) {
    for (let i = 0; i < job.totalChunks; i++) {
        const file = await fs.stat(path.join(directory, `chunk-${i}`)).catch(() => null);
        if (!file?.isFile() || file.size !== Math.min(IMPORT_CHUNK_BYTES, job.size - i * IMPORT_CHUNK_BYTES)) throw new AppError("File chưa tải đủ. Chọn lại file để tiếp tục phần còn thiếu.", 409);
    }
}

export async function assembleImport(directory, job) {
    await verifyImportChunks(directory, job);
    async function* parts() { for (let i = 0; i < job.totalChunks; i++) yield* createReadStream(path.join(directory, `chunk-${i}`)); }
    const output = path.join(directory, "input.tar");
    await pipeline(Readable.from(parts()), createWriteStream(`${output}.part`, { flags: "wx", mode: 0o600 }));
    await fs.rename(`${output}.part`, output);
    for (let i = 0; i < job.totalChunks; i++) await fs.unlink(path.join(directory, `chunk-${i}`));
    return output;
}

export async function copyImportMedia(bundle, destination, files) {
    await fs.mkdir(destination, { mode: 0o700 });
    for (const file of files.filter((entry) => entry.path.startsWith("uploads/"))) {
        const relative = file.path.slice(8).split("/");
        const output = path.join(destination, ...relative);
        await fs.mkdir(path.dirname(output), { recursive: true, mode: 0o700 });
        await fs.copyFile(path.join(bundle, "uploads", ...relative), output, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
        await fs.chmod(output, 0o600);
    }
}
