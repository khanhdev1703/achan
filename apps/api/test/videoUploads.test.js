import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { createVideoUploadStore, VIDEO_CHUNK_SIZE, MAX_VIDEO_SIZE } from "../src/utils/videoUploads.js";

const teacherId = "teacher";
const target = { type: "lesson", id: "lesson" };
const input = { teacherId, target, name: "Bai3-TEST.mp4", type: "video/mp4" };
const setup = async (t) => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "achan-video-upload-"));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    return { store: createVideoUploadStore({ dir }), dir };
};

test("1 GiB video is reassembled byte-for-byte (SHA-256), including a retried chunk", async (t) => {
    const { store, dir } = await setup(t);
    const size = 1024 * 1024 * 1024;
    const session = await store.create({ ...input, size });
    assert.equal(session.totalChunks, 128);
    const originalHash = createHash("sha256");
    for (let index = 0; index < session.totalChunks; index++) {
        const buffer = Buffer.alloc(Math.min(VIDEO_CHUNK_SIZE, size - index * VIDEO_CHUNK_SIZE), index + 1);
        originalHash.update(buffer);
        await store.putChunk({ id: session.id, teacherId, index, buffer });
        if (index === 0) await store.putChunk({ id: session.id, teacherId, index, buffer });
    }
    const video = await store.consume({ id: session.id, teacherId, target });
    const assembledHash = createHash("sha256");
    for await (const buffer of createReadStream(video.path)) assembledHash.update(buffer);
    assert.equal(assembledHash.digest("hex"), originalHash.digest("hex"));
    assert.equal(video.size, size);
    assert.equal((await fs.stat(video.path)).size, size);
    assert.equal(video.originalname, input.name);
    assert.deepEqual(await fs.readdir(dir), [path.basename(video.path)]);
    await assert.rejects(store.consume({ id: session.id, teacherId, target }), { statusCode: 410 });
});

test("validates size, type, chunk boundaries, destination, ownership and safe upload IDs", async (t) => {
    const { store } = await setup(t);
    for (const size of [0, -1, MAX_VIDEO_SIZE + 1, 1.5]) {
        await assert.rejects(store.create({ ...input, size }), { statusCode: 400 });
    }
    for (const type of ["text/plain", "__proto__", ["video/mp4"]]) {
        await assert.rejects(store.create({ ...input, size: 10, type }), { statusCode: 400 });
    }
    const session = await store.create({ ...input, size: 10 });
    const chunk = { id: session.id, teacherId, index: 0, buffer: Buffer.alloc(10) };
    await assert.rejects(store.putChunk({ ...chunk, teacherId: "other" }), { statusCode: 403 });
    await assert.rejects(store.putChunk({ ...chunk, index: 1 }), { statusCode: 400 });
    await assert.rejects(store.putChunk({ ...chunk, buffer: Buffer.alloc(9) }), { statusCode: 400 });
    await assert.rejects(store.putChunk({ ...chunk, id: "../outside" }), { statusCode: 400 });
    await store.putChunk(chunk);
    await assert.rejects(store.putChunk({ ...chunk, buffer: Buffer.alloc(10, 1) }), { statusCode: 400 });
    await assert.rejects(store.consume({ id: session.id, teacherId, target: { type: "course", id: target.id } }), { statusCode: 403 });
    await assert.rejects(store.consume({ id: session.id, teacherId, target: { ...target, id: "other" } }), { statusCode: 403 });
    await assert.rejects(store.cancel({ id: session.id, teacherId: "other" }), { statusCode: 403 });
    const video = await store.consume({ id: session.id, teacherId, target });
    assert.equal((await fs.readFile(video.path)).length, 10);
});

test("missing chunks cannot be saved, out-of-order chunks assemble in order, cancellation removes parts", async (t) => {
    const { store, dir } = await setup(t);
    const session = await store.create({ ...input, size: VIDEO_CHUNK_SIZE + 3 });
    await store.putChunk({ id: session.id, teacherId, index: 1, buffer: Buffer.from("end") });
    await assert.rejects(store.consume({ id: session.id, teacherId, target }), { statusCode: 409 });
    await store.putChunk({ id: session.id, teacherId, index: 0, buffer: Buffer.alloc(VIDEO_CHUNK_SIZE, 7) });
    const video = await store.consume({ id: session.id, teacherId, target });
    const bytes = await fs.readFile(video.path);
    assert.equal(bytes[0], 7);
    assert.equal(bytes.subarray(-3).toString(), "end");
    await fs.rm(video.path);
    const abandoned = await store.create({ ...input, size: 3 });
    await store.putChunk({ id: abandoned.id, teacherId, index: 0, buffer: Buffer.from("abc") });
    await store.cancel({ id: abandoned.id, teacherId });
    await store.cancel({ id: abandoned.id, teacherId });
    assert.deepEqual(await fs.readdir(dir), []);
});

test("expired sessions are rejected and abandoned parts are handled by the existing sweeper", async (t) => {
    const { store, dir } = await setup(t);
    const session = await store.create({ ...input, size: 3 });
    const manifest = path.join(dir, `${session.id}.video-upload.json`);
    const metadata = JSON.parse(await fs.readFile(manifest, "utf8"));
    metadata.createdAt = Date.now() - 25 * 60 * 60 * 1000;
    await fs.writeFile(manifest, JSON.stringify(metadata));
    await assert.rejects(store.putChunk({ id: session.id, teacherId, index: 0, buffer: Buffer.from("abc") }), { statusCode: 410 });
    const { removeStaleTempFiles } = await import("../src/utils/tempFiles.js");
    const past = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await fs.utimes(manifest, past, past);
    assert.equal(await removeStaleTempFiles({ dir }), 1);
    assert.deepEqual(await fs.readdir(dir), []);
});
