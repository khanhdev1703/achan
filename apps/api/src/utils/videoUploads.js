import fs from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import AppError from "./appError.js";

export const VIDEO_CHUNK_SIZE = 8 * 1024 * 1024;
export const MAX_VIDEO_SIZE = 1024 * 1024 * 1024;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const EXTENSIONS = { "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov" };

// All session artifacts are ordinary files in tmp/uploads, so the existing
// 24-hour sweeper also removes abandoned uploads and interrupted writes.
export const createVideoUploadStore = ({ dir = path.resolve("tmp/uploads") } = {}) => {
    const filename = (id, suffix) => {
        if (typeof id !== "string" || !UUID.test(id)) {
            throw new AppError("Phiên tải video không hợp lệ.", 400);
        }
        return path.join(dir, `${id}.${suffix}`);
    };

    const read = async (id, teacherId) => {
        let session;
        try {
            session = JSON.parse(await fs.readFile(filename(id, "video-upload.json"), "utf8"));
        } catch (error) {
            if (error.code === "ENOENT") throw new AppError("Phiên tải video đã hết hạn. Vui lòng chọn video và tải lại.", 410);
            throw error;
        }
        if (session.teacherId !== teacherId) throw new AppError("Bạn không có quyền sử dụng phiên tải video này.", 403);
        if (Date.now() - session.createdAt >= MAX_AGE_MS) throw new AppError("Phiên tải video đã hết hạn. Vui lòng tải lại.", 410);
        return session;
    };

    const locked = async (id, action) => {
        const lockPath = filename(id, "video-upload.lock");
        let lock;
        try {
            lock = await fs.open(lockPath, "wx");
        } catch (error) {
            if (error.code === "EEXIST") throw new AppError("Video đang được xử lý. Vui lòng thử lại.", 409);
            throw error;
        }
        try {
            return await action();
        } finally {
            await lock.close();
            await fs.rm(lockPath, { force: true });
        }
    };

    const removeSession = async (id, session) => {
        for (let index = 0; index < session.totalChunks; index++) {
            await fs.rm(filename(id, `${index}.video-chunk`), { force: true });
        }
        await fs.rm(filename(id, "video-upload.json"), { force: true });
    };

    return {
        async create({ teacherId, target, name, type, size }) {
            if (!target || !["course", "lesson"].includes(target.type) || typeof target.id !== "string" || !target.id) {
                throw new AppError("Bài học hoặc khóa học không hợp lệ.", 400);
            }
            if (typeof name !== "string" || !name.trim() || name.length > 255 || typeof type !== "string" || !Object.hasOwn(EXTENSIONS, type)) {
                throw new AppError("Chỉ hỗ trợ video MP4, WebM hoặc MOV.", 400);
            }
            if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_VIDEO_SIZE) {
                throw new AppError("Video phải có dung lượng lớn hơn 0 và không vượt quá 1GB.", 400);
            }
            const id = randomUUID();
            const session = {
                teacherId, target: { type: target.type, id: target.id },
                name: path.basename(name), type, size,
                chunkSize: VIDEO_CHUNK_SIZE, totalChunks: Math.ceil(size / VIDEO_CHUNK_SIZE), createdAt: Date.now(),
            };
            await fs.mkdir(dir, { recursive: true });
            await fs.writeFile(filename(id, "video-upload.json"), JSON.stringify(session), { flag: "wx" });
            return { id, chunkSize: session.chunkSize, totalChunks: session.totalChunks };
        },

        async putChunk({ id, teacherId, index, buffer }) {
            return locked(id, async () => {
                const session = await read(id, teacherId);
                if (!Number.isSafeInteger(index) || index < 0 || index >= session.totalChunks) {
                    throw new AppError("Thứ tự phần video không hợp lệ.", 400);
                }
                const expectedSize = Math.min(session.chunkSize, session.size - index * session.chunkSize);
                if (!Buffer.isBuffer(buffer) || buffer.length !== expectedSize) {
                    throw new AppError("Phần video có dung lượng không hợp lệ. Vui lòng thử tải lại.", 400);
                }
                const chunkPath = filename(id, `${index}.video-chunk`);
                try {
                    const existing = await fs.readFile(chunkPath);
                    if (!existing.equals(buffer)) throw new AppError("Phần video đã tải có nội dung khác. Vui lòng tải lại video.", 400);
                    return { index };
                } catch (error) {
                    if (error.code !== "ENOENT") throw error;
                }
                const partial = filename(id, `${index}.${randomUUID()}.part`);
                try {
                    await fs.writeFile(partial, buffer, { flag: "wx" });
                    // Existing chunks are immutable; retries above acknowledge the same
                    // bytes without replacing a file that Windows may still have open.
                    await fs.rename(partial, chunkPath);
                } finally {
                    await fs.rm(partial, { force: true });
                }
                return { index };
            });
        },

        async consume({ id, teacherId, target }) {
            return locked(id, async () => {
                const session = await read(id, teacherId);
                if (session.target.type !== target.type || session.target.id !== target.id) {
                    throw new AppError("Video không thuộc bài học hoặc khóa học này.", 403);
                }
                for (let index = 0; index < session.totalChunks; index++) {
                    const stat = await fs.stat(filename(id, `${index}.video-chunk`)).catch((error) => {
                        if (error.code === "ENOENT") throw new AppError("Video chưa tải đủ. Vui lòng thử lại.", 409);
                        throw error;
                    });
                    if (stat.size !== Math.min(session.chunkSize, session.size - index * session.chunkSize)) {
                        throw new AppError("Phần video bị thiếu dữ liệu. Vui lòng tải lại.", 409);
                    }
                }
                const output = filename(id, `assembled${EXTENSIONS[session.type]}`);
                try {
                    async function* parts() {
                        for (let index = 0; index < session.totalChunks; index++) {
                            yield* createReadStream(filename(id, `${index}.video-chunk`));
                        }
                    }
                    // Stream the original bytes in order; no encoding or compression.
                    await pipeline(Readable.from(parts()), createWriteStream(output, { flags: "wx" }));
                    const stat = await fs.stat(output);
                    if (stat.size !== session.size) throw new AppError("Video chưa được ghép đầy đủ. Vui lòng tải lại.", 409);
                    await removeSession(id, session);
                    return { path: output, originalname: session.name, mimetype: session.type, size: session.size };
                } catch (error) {
                    await fs.rm(output, { force: true });
                    throw error;
                }
            });
        },

        async cancel({ id, teacherId }) {
            return locked(id, async () => {
                let session;
                try {
                    session = await read(id, teacherId);
                } catch (error) {
                    if (error.statusCode === 410) return;
                    throw error;
                }
                await removeSession(id, session);
            });
        },
    };
};

export default createVideoUploadStore();
