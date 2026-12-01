import test from "node:test";
import assert from "node:assert/strict";
import { saveLessonWithVideo, getVideoUploadErrorMessage, MAX_VIDEO_CHUNK_SIZE } from "../src/features/lessons/lib/videoUpload.js";

const setup = (method = "put") => {
    const data = new FormData();
    data.append("title", "Bài học");
    data.append("isFree", "true");
    data.append("video", new File(["0123456789"], "video.mp4", { type: "video/mp4" }));
    return { method, url: method === "put" ? "/lessons/lesson" : "/lessons/course/course", target: { type: method === "put" ? "lesson" : "course", id: method === "put" ? "lesson" : "course" }, data, wait: async () => {} };
};

for (const method of ["post", "put"]) {
    test(`${method}: slices original bytes, retries only failed chunk, sends upload ID with lesson fields`, async () => {
        const chunks = [];
        const progress = [];
        let retried = false;
        let saved = 0;
        const client = {
            post: async (url, body) => {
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
        const send = client[method];
        client[method] = async (url, payload, config) => {
            if (url === setup(method).url) {
                saved++;
                assert.equal(payload.get("title"), "Bài học");
                assert.equal(payload.get("isFree"), "true");
                assert.equal(payload.get("video"), null);
                assert.equal(payload.get("videoUploadId"), "session");
                assert.ok(config.timeout > 0);
                return { data: { success: true } };
            }
            return send(url, payload, config);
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
