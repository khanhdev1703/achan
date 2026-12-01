import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs/promises";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import env from "../src/config/env.js";
import { videoUploadLimiter } from "../src/middlewares/rateLimiter.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import lessonService from "../src/modules/lessons/lesson.service.js";
import videoUploads from "../src/utils/videoUploads.js";

test("upload bypasses exhausted shared IP quota, retains account limits and isolates teachers", async (t) => {
    const teacher = "test-rate-teacher";
    const otherTeacher = "test-rate-other-teacher";
    const paths = [];
    const sessions = [];
    t.mock.method(courseRepository, "findById", async (id) => ({ id, teacherId: id === "course-other" ? otherTeacher : teacher, isDelete: false }));
    t.mock.method(lessonService, "createLesson", async ({ video }) => {
        assert.equal((await fs.readFile(video.path)).toString(), "abc");
        paths.push(video.path);
        return { id: "saved-lesson" };
    });
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => {
        for (const session of sessions) await videoUploads.cancel(session);
        for (const filepath of paths) await fs.rm(filepath, { force: true });
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    const tokens = new Map([teacher, otherTeacher].map((id) => [id, jwt.sign({ id, role: "TEACHER" }, env.JWT_SECRET)]));
    const request = (url, { teacherId = teacher, ...options } = {}) => fetch(`${base}${url}`, {
        ...options, headers: { Authorization: `Bearer ${tokens.get(teacherId)}`, ...options.headers },
    });
    const init = async (teacherId = teacher) => {
        const response = await request("/api/lessons/video-uploads", {
            teacherId, method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "test.mp4", type: "video/mp4", size: 3, target: { type: "course", id: teacherId === teacher ? "course" : "course-other" } }),
        });
        assert.equal(response.status, 201);
        const { data } = await response.json();
        sessions.push({ id: data.id, teacherId });
        return data.id;
    };
    const put = (id, teacherId = teacher) => request(`/api/lessons/video-uploads/${id}/chunks/0`, {
        teacherId, method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: "abc",
    });

    // Exhaust the actual app's regular API quota, then upload anyway.
    for (let index = 0; index < 200; index++) assert.equal((await request("/health")).status, 200);
    assert.equal((await request("/health")).status, 429);
    const id = await init();
    for (let index = 0; index < 210; index++) assert.equal((await put(id)).status, 200);
    const completed = await request(`/api/lessons/video-uploads/${id}/complete`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: { type: "course", id: "course" }, title: "Video" }),
    });
    assert.equal(completed.status, 201);
    assert.equal((await completed.json()).data.id, "saved-lesson");

    // A teacher can send up to 600 upload requests per minute. Another teacher
    // on the same IP has their own quota, and 429 includes a usable Retry-After.
    videoUploadLimiter.resetKey(teacher);
    const nextId = await init();
    for (let index = 0; index < 599; index++) assert.equal((await put(nextId)).status, 200);
    const limited = await put(nextId);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get("retry-after")) > 0);
    assert.equal((await limited.json()).code, "VIDEO_UPLOAD_RATE_LIMIT");
    const otherId = await init(otherTeacher);
    assert.equal((await put(otherId, otherTeacher)).status, 200);
    assert.equal((await request("/health")).status, 429);
});
