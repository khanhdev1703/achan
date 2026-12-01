import test from "node:test";
import assert from "node:assert/strict";
import { saveLessonWithVideo, getVideoUploadErrorMessage, getVideoUploadRetryDelay, MAX_VIDEO_CHUNK_SIZE, MAX_VIDEO_SIZE } from "../src/features/lessons/lib/videoUpload.js";

const setup = (method = "put") => {
    const data = new FormData();
    data.append("title", "Bài học");
    data.append("isFree", "true");
    data.append("video", new File(["0123456789"], "video.mp4", { type: "video/mp4" }));
    return { method, url: method === "put" ? "/lessons/lesson" : "/lessons/course/course", target: { type: method === "put" ? "lesson" : "course", id: method === "put" ? "lesson" : "course" }, data, wait: async () => {} };
};

for (const method of ["post", "put"]) {
    test(`${method}: slices original bytes, retries only failed chunk, completes through upload endpoint`, async () => {
        const chunks = [];
        const progress = [];
        let retried = false;
        let saved = 0;
        const client = {
            post: async (url, body, config) => {
                if (url.endsWith("/complete")) {
                    saved++;
                    assert.equal(url, "/lessons/video-uploads/session/complete");
                    assert.equal(body.title, "Bài học");
                    assert.equal(body.isFree, "true");
                    assert.deepEqual(body.target, setup(method).target);
                    assert.equal(body.video, undefined);
                    assert.ok(config.timeout > 0);
                    return { data: { success: true } };
                }
                assert.equal(url, "/lessons/video-uploads");
                assert.equal(body.size, 10);
                assert.equal(body.type, "video/mp4");
                return { data: { data: { id: "session", chunkSize: 4, totalChunks: 3 } } };
            },
            put: async (url, chunk, config) => {
                assert.ok(chunk.size <= MAX_VIDEO_CHUNK_SIZE);
                assert.ok(config.timeout > 0);
                config.onUploadProgress({ loaded: chunk.size });
                if (url.endsWith("/1") && !retried) {
                    retried = true;
                    throw new Error("network interruption");
                }
                chunks.push(await chunk.text());
            },
            delete: async () => assert.fail("successful upload should not be canceled"),
        };
        const result = await saveLessonWithVideo({ ...setup(method), client, onProgress: (value) => progress.push(value) });
        assert.deepEqual(result, { success: true });
        assert.equal(chunks.join(""), "0123456789");
        assert.equal(saved, 1);
        assert.equal(retried, true);
        assert.equal(progress.at(-1), 100);
        assert.deepEqual(progress, [...progress].sort((a, b) => a - b));
    });
}

test("persistent network failures stop after three attempts and clean the session", async () => {
    let attempts = 0;
    let canceled = 0;
    const client = {
        post: async () => ({ data: { data: { id: "session", chunkSize: 4, totalChunks: 3 } } }),
        put: async () => { attempts++; throw new Error("offline"); },
        delete: async () => { canceled++; },
    };
    await assert.rejects(saveLessonWithVideo({ ...setup(), client }), { videoUploadStage: "uploading" });
    assert.equal(attempts, 3);
    assert.equal(canceled, 1);
});

test("permission/size errors are not retried; uncertain final saves are never automatically resubmitted", async () => {
    for (const status of [400, 401, 403, 413]) {
        let attempts = 0;
        const client = {
            post: async () => ({ data: { data: { id: "session", chunkSize: 4, totalChunks: 3 } } }),
            put: async () => { attempts++; throw { response: { status } }; },
            delete: async () => {},
        };
        await assert.rejects(saveLessonWithVideo({ ...setup(), client }));
        assert.equal(attempts, 1);
    }
    let finalRequests = 0;
    const args = setup("post");
    const client = {
        post: async (url) => {
            if (url.endsWith("video-uploads")) return { data: { data: { id: "session", chunkSize: 4, totalChunks: 3 } } };
            finalRequests++;
            throw new Error("response lost");
        },
        put: async () => {}, delete: async () => {},
    };
    await assert.rejects(saveLessonWithVideo({ ...args, client }), { videoUploadStage: "saving" });
    assert.equal(finalRequests, 1);
});

test("lessons without video keep the existing request; invalid server chunk size is rejected", async () => {
    const args = setup();
    args.data.delete("video");
    const client = { put: async (url, data, config) => {
        assert.equal(url, args.url);
        assert.equal(data.get("title"), "Bài học");
        assert.ok(config.timeout > 0);
        return { data: { success: true } };
    } };
    assert.deepEqual(await saveLessonWithVideo({ ...args, client }), { success: true });
    await assert.rejects(saveLessonWithVideo({ ...setup(), client: {
        post: async () => ({ data: { data: { id: "session", chunkSize: 100 * 1024 * 1024, totalChunks: 1 } } }),
    } }));
});

test("upload errors distinguish disconnection, uncertain save and server messages", () => {
    assert.match(getVideoUploadErrorMessage({ videoUploadStage: "uploading" }), /kết nối mạng/);
    assert.match(getVideoUploadErrorMessage({ videoUploadStage: "saving" }), /kiểm tra trước khi thử lại/);
    assert.match(getVideoUploadErrorMessage({ response: { status: 413 } }), /dung lượng/);
    assert.equal(getVideoUploadErrorMessage({ response: { data: { message: "Không có quyền" } } }), "Không có quyền");
    assert.equal(getVideoUploadErrorMessage({}, "fallback"), "fallback");
});

test("429 honours Retry-After on init, chunk and completion without restarting uploaded chunks", async () => {
    const waits = [];
    const attempts = { init: 0, chunk: 0, complete: 0 };
    const limited = (seconds) => Object.assign(new Error("rate limited"), {
        response: { status: 429, headers: { "retry-after": String(seconds) } },
    });
    const client = {
        post: async (url) => {
            if (url.endsWith("video-uploads")) {
                if (++attempts.init === 1) throw limited(3);
                return { data: { data: { id: "session", chunkSize: 10, totalChunks: 1 } } };
            }
            if (++attempts.complete === 1) throw limited(7);
            return { data: { success: true } };
        },
        put: async () => { if (++attempts.chunk === 1) throw limited(5); },
        delete: async () => assert.fail("do not cancel an upload while waiting for rate limit reset"),
    };
    assert.deepEqual(await saveLessonWithVideo({ ...setup(), client, wait: async (ms) => { waits.push(ms); } }), { success: true });
    assert.deepEqual(waits, [3000, 5000, 7000]);
    assert.deepEqual(attempts, { init: 2, chunk: 2, complete: 2 });
});

test("Retry-After accepts seconds, HTTP dates and Headers objects, with safe fallback", () => {
    const now = Date.UTC(2026, 11, 1, 12, 0, 0);
    const response = (headers) => ({ response: { status: 429, headers } });
    assert.equal(getVideoUploadRetryDelay(response({ "retry-after": "10" }), 0, now), 10_000);
    assert.equal(getVideoUploadRetryDelay(response({ "Retry-After": new Date(now + 12_000).toUTCString() }), 0, now), 12_000);
    assert.equal(getVideoUploadRetryDelay(response(new Headers({ "Retry-After": "4" })), 0, now), 4000);
    for (const value of [undefined, "", "invalid", "-5"]) {
        assert.equal(getVideoUploadRetryDelay(response({ "retry-after": value }), 0, now), 60_000);
    }
    assert.equal(getVideoUploadRetryDelay(new Error("offline"), 1, now), 1200);
    assert.equal(MAX_VIDEO_SIZE, 1024 ** 3);
});
