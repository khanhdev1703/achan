import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import lessonRoutes from "../src/modules/lessons/lesson.routes.js";
import lessonVideoUploadRoutes from "../src/modules/lessons/lessonVideoUpload.js";
import lessonService from "../src/modules/lessons/lesson.service.js";
import lessonRepository from "../src/modules/lessons/lesson.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import errorMiddleware from "../src/middlewares/errorMiddleware.js";
import env from "../src/config/env.js";
import videoUploads, { VIDEO_CHUNK_SIZE } from "../src/utils/videoUploads.js";
import { saveLessonWithVideo } from "../../web/src/features/lessons/lib/videoUpload.js";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

test("HTTP upload protocol: auth, ownership, chunk limits, create/update and unchanged bytes", async (t) => {
    const teacher = "test-video-teacher";
    const course = { id: "test-video-course", teacherId: teacher, isDelete: false };
    t.mock.method(courseRepository, "findById", async (id) => id === course.id ? course : null);
    t.mock.method(lessonRepository, "findById", async (id) => id === "test-video-lesson" ? { id, courseId: course.id } : null);
    const original = Buffer.alloc(VIDEO_CHUNK_SIZE + 77, 23);
    original.write("original video bytes", VIDEO_CHUNK_SIZE);
    const savedPaths = [];
    const saveLesson = async (input) => {
        assert.equal(input.teacherId, teacher);
        assert.equal(input.title, "Bài kiểm tra");
        assert.equal(hash(await fs.readFile(input.video.path)), hash(original));
        assert.equal(input.video.originalname, "original.mp4");
        savedPaths.push(input.video.path);
        return { id: "test-video-lesson", title: input.title, video: "/uploads/lessons/test.mp4" };
    };
    t.mock.method(lessonService, "createLesson", saveLesson);
    t.mock.method(lessonService, "updateLesson", saveLesson);
    const app = express();
    app.use(express.json());
    app.use("/api/lessons/video-uploads", lessonVideoUploadRoutes);
    app.use("/api/lessons", lessonRoutes);
    app.use(errorMiddleware);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const uploads = [];
    t.after(async () => {
        for (const id of uploads) await videoUploads.cancel({ id, teacherId: teacher });
        for (const filepath of savedPaths) await fs.rm(filepath, { force: true });
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const token = (id = teacher, role = "TEACHER") => jwt.sign({ id, role }, env.JWT_SECRET);
    const request = async (url, { accessToken = token(), ...options } = {}) => fetch(`${base}${url}`, {
        ...options, headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...options.headers },
    });
    const init = (accessToken = token(), target = { type: "course", id: course.id }) => request("/lessons/video-uploads", {
        accessToken, method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "original.mp4", size: original.length, type: "video/mp4", target }),
    });
    assert.equal((await init(null)).status, 401);
    assert.equal((await init(token("student", "STUDENT"))).status, 403);
    assert.equal((await init(token("other-teacher"))).status, 403);
    assert.equal((await init(token(), { type: "lesson", id: "missing-lesson" })).status, 404);

    const started = await (await init()).json();
    uploads.push(started.data.id);
    const chunkUrl = `/lessons/video-uploads/${started.data.id}/chunks/0`;
    assert.equal((await request(chunkUrl, { method: "PUT", accessToken: token("other-teacher"), headers: { "Content-Type": "application/octet-stream" }, body: original.subarray(0, VIDEO_CHUNK_SIZE) })).status, 403);
    assert.equal((await request(chunkUrl, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: original })).status, 413);
    const incomplete = new FormData();
    incomplete.append("title", "Bài kiểm tra");
    incomplete.append("videoUploadId", started.data.id);
    assert.equal((await request(`/lessons/course/${course.id}`, { method: "POST", body: incomplete })).status, 409);
    assert.equal(lessonService.createLesson.mock.callCount(), 0);

    // Exercise the real frontend helper through HTTP and the real backend routes.
    const call = async (method, url, body, config = {}) => {
        const isJson = body && !(body instanceof FormData) && !(body instanceof Blob);
        if (body instanceof Blob) {
            assert.ok(body.size <= VIDEO_CHUNK_SIZE);
            config.onUploadProgress?.({ loaded: body.size });
        }
        const response = await request(url, {
            method, body: isJson ? JSON.stringify(body) : body,
            headers: { ...(isJson ? { "Content-Type": "application/json" } : {}), ...config.headers },
        });
        const data = response.status === 204 ? undefined : await response.json();
        if (!response.ok) throw Object.assign(new Error(data.message), { response: { status: response.status, data } });
        if (url === "/lessons/video-uploads") uploads.push(data.data.id);
        return { data };
    };
    const client = {
        post: (url, body, config) => call("POST", url, body, config),
        put: (url, body, config) => call("PUT", url, body, config),
        delete: (url, config) => call("DELETE", url, undefined, config),
    };
    for (const method of ["post", "put"]) {
        const data = new FormData();
        data.append("title", "Bài kiểm tra");
        data.append("video", new File([original], "original.mp4", { type: "video/mp4" }));
        const creating = method === "post";
        const result = await saveLessonWithVideo({
            client, method, data,
            url: creating ? `/lessons/course/${course.id}` : "/lessons/test-video-lesson",
            target: creating ? { type: "course", id: course.id } : { type: "lesson", id: "test-video-lesson" },
        });
        assert.equal(result.success, true);
        assert.equal(result.data.id, "test-video-lesson");
    }
    assert.equal(lessonService.createLesson.mock.callCount(), 1);
    assert.equal(lessonService.updateLesson.mock.callCount(), 1);
});
