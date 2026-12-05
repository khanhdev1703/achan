import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import jwt from "jsonwebtoken";
import lessonAudioService, { inspectMp3 } from "../src/modules/lessons/lessonAudio.service.js";
import lessonRepository from "../src/modules/lessons/lesson.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import storage from "../src/utils/storage/index.js";
import courseService from "../src/modules/courses/course.service.js";
import lessonService from "../src/modules/lessons/lesson.service.js";

process.env.JWT_SECRET ||= "test-secret";
const { default: env } = await import("../src/config/env.js");
const { default: lessonRoutes } = await import("../src/modules/lessons/lesson.routes.js");
const { default: mediaAuth } = await import("../src/middlewares/mediaAuth.js");
const { default: errorMiddleware } = await import("../src/middlewares/errorMiddleware.js");
const { prisma } = await import("../src/config/database.js");

const args = { lessonId: "lesson", teacherId: "owner" };
const file = { originalname: Buffer.from("Bài nghe.mp3", "utf8").toString("latin1"), mimetype: "audio/mpeg", path: "test.mp3" };
const setup = (t, audio = "/uploads/listening/old.mp3") => {
    t.mock.method(lessonRepository, "findById", async () => ({ id: "lesson", courseId: "course", audio }));
    t.mock.method(courseRepository, "findById", async () => ({ id: "course", teacherId: "owner", isDelete: false }));
    t.mock.method(lessonAudioService, "inspectMp3", async () => {});
    const upload = t.mock.method(storage, "upload", async () => ({ url: "/uploads/listening/new.mp3" }));
    const remove = t.mock.method(storage, "remove", async () => {});
    const replace = t.mock.method(lessonRepository, "replaceAudio", async () => ({ count: 1 }));
    return { upload, remove, replace };
};

test("audio: chỉ chủ khóa học được tải/thay/xóa file", async (t) => {
    const { upload, replace } = setup(t);
    for (const remove of [false, true]) {
        await assert.rejects(lessonAudioService.save({ ...args, teacherId: "other", file, remove }), error => error.statusCode === 403);
    }
    assert.equal(upload.mock.callCount(), 0);
    assert.equal(replace.mock.callCount(), 0);
});

test("audio: trang khóa học công khai và chi tiết bài bị khóa không lộ file MP3", async (t) => {
    const lesson = { id: "lesson", audio: "/uploads/listening/test.mp3", audioName: "test.mp3", courseId: "course", isFree: false };
    const course = { id: "course", status: true, isDelete: false, lessons: [lesson] };
    t.mock.method(courseRepository, "findByIdWithDetails", async () => course);
    t.mock.method(courseRepository, "findById", async () => course);
    t.mock.method(lessonRepository, "findById", async () => lesson);
    const originalEnrollment = prisma.enrollment.findUnique;
    t.after(() => { prisma.enrollment.findUnique = originalEnrollment; });
    prisma.enrollment.findUnique = async () => null;
    assert.equal((await courseService.getCourseDetails("course")).lessons[0].audio, null);
    assert.equal((await lessonService.getLessonById({ lessonId: "lesson", userId: "student", role: "STUDENT" })).audio, null);
    lesson.isFree = true;
    assert.equal((await courseService.getCourseDetails("course")).lessons[0].audio, lesson.audio);
    course.status = false;
    assert.equal((await courseService.getCourseDetails("course")).lessons[0].audio, null);
});

test("audio: thiếu bài học hoặc khóa học đã xóa thì từ chối", async (t) => {
    setup(t);
    t.mock.method(courseRepository, "findById", async () => ({ teacherId: "owner", isDelete: true }));
    await assert.rejects(lessonAudioService.save({ ...args, file }), error => error.statusCode === 404);
});

test("audio: tải file mới chỉ lưu một URL và xóa file cũ sau khi lưu", async (t) => {
    const { upload, remove, replace } = setup(t);
    const result = await lessonAudioService.save({ ...args, file });
    assert.deepEqual(result, { id: "lesson", audio: "/uploads/listening/new.mp3", audioName: "Bài nghe.mp3" });
    assert.equal(upload.mock.calls[0].arguments[1], "listening");
    assert.deepEqual(replace.mock.calls[0].arguments, ["lesson", "/uploads/listening/old.mp3", { audio: result.audio, audioName: result.audioName }]);
    assert.deepEqual(remove.mock.calls[0].arguments, ["/uploads/listening/old.mp3"]);
});

test("audio: tải lần đầu hỗ trợ bài chưa có trường audio", async (t) => {
    const { remove, replace } = setup(t, null);
    await lessonAudioService.save({ ...args, file });
    assert.equal(replace.mock.calls[0].arguments[1], null);
    assert.equal(remove.mock.callCount(), 0);
});

test("audio: lưu lỗi hoặc có lượt thay file đồng thời thì dọn file mới và giữ file cũ", async (t) => {
    const { remove } = setup(t);
    t.mock.method(lessonRepository, "replaceAudio", async () => ({ count: 0 }));
    await assert.rejects(lessonAudioService.save({ ...args, file }), error => error.statusCode === 409);
    assert.deepEqual(remove.mock.calls.map(call => call.arguments[0]), ["/uploads/listening/new.mp3"]);
    t.mock.method(lessonRepository, "replaceAudio", async () => { throw new Error("database failed"); });
    await assert.rejects(lessonAudioService.save({ ...args, file }), /database failed/);
    assert.deepEqual(remove.mock.calls.map(call => call.arguments[0]), ["/uploads/listening/new.mp3", "/uploads/listening/new.mp3"]);
});

test("audio: xóa file xóa cả URL và tên; không có file upload trả 400", async (t) => {
    const { upload, remove } = setup(t);
    await assert.rejects(lessonAudioService.save(args), error => error.statusCode === 400);
    const result = await lessonAudioService.save({ ...args, remove: true });
    assert.deepEqual(result, { id: "lesson", audio: null, audioName: null });
    assert.equal(upload.mock.callCount(), 0);
    assert.deepEqual(remove.mock.calls[0].arguments, ["/uploads/listening/old.mp3"]);
});

// MPEG-1 Layer III frames: đủ dài để ffprobe nhận dạng MP3 mà không cần tải fixture bên ngoài.
const mp3Bytes = () => Buffer.concat(Array.from({ length: 40 }, () => {
    const frame = Buffer.alloc(417);
    Buffer.from([0xff, 0xfb, 0x90, 0x64]).copy(frame);
    return frame;
}));

test("audio: kiểm tra nội dung thực, không chấp nhận văn bản đổi đuôi .mp3", async (t) => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "achan-mp3-"));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const valid = path.join(dir, "valid.mp3");
    const invalid = path.join(dir, "invalid.mp3");
    await fs.writeFile(valid, mp3Bytes());
    await fs.writeFile(invalid, "not an audio file");
    await inspectMp3(valid);
    await assert.rejects(inspectMp3(invalid), error => error.statusCode === 400);
});

const serverFor = async (t, app) => {
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}`;
};

test("audio routes: auth, MP3, một file duy nhất và cleanup file tạm", async (t) => {
    setup(t);
    const saved = t.mock.method(lessonAudioService, "save", async ({ file: uploaded }) => {
        assert.equal(uploaded.mimetype, "audio/mpeg");
        assert.equal((await fs.stat(uploaded.path)).size, mp3Bytes().length);
        return { id: "lesson", audio: "/uploads/listening/new.mp3" };
    });
    const app = express();
    app.use("/lessons", lessonRoutes);
    app.use(errorMiddleware);
    const url = await serverFor(t, app);
    const request = async (role, files) => {
        const form = new FormData();
        for (const name of files) form.append("audio", new Blob([mp3Bytes()], { type: "audio/mpeg" }), name);
        return fetch(`${url}/lessons/lesson/audio`, {
            method: "PUT", body: form,
            headers: role ? { authorization: `Bearer ${jwt.sign({ id: "owner", role }, env.JWT_SECRET)}` } : {},
        });
    };
    assert.equal((await request(null, ["test.mp3"])).status, 401);
    assert.equal((await request("STUDENT", ["test.mp3"])).status, 403);
    assert.equal((await request("TEACHER", ["test.wav"])).status, 400);
    assert.equal((await request("TEACHER", ["a.mp3", "b.mp3"])).status, 400);
    assert.equal((await request("TEACHER", ["test.mp3"])).status, 200);
    assert.equal(saved.mock.callCount(), 1);
    // Controller dọn file trong finally sau khi gửi response.
    const uploadedPath = saved.mock.calls[0].arguments[0].file.path;
    await new Promise(resolve => setTimeout(resolve, 30));
    await assert.rejects(fs.stat(uploadedPath), { code: "ENOENT" });
});

test("audio media: quyền học liệu và HTTP Range để tua", async (t) => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "achan-media-"));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    await fs.writeFile(path.join(dir, "test.mp3"), mp3Bytes());
    let isFree = false;
    const originalFindMany = prisma.lesson.findMany;
    const originalEnrollment = prisma.enrollment.findUnique;
    t.after(() => { prisma.lesson.findMany = originalFindMany; prisma.enrollment.findUnique = originalEnrollment; });
    prisma.lesson.findMany = async ({ where }) => {
        assert.deepEqual(where, { audio: "/uploads/listening/test.mp3" });
        return [{ isFree, course: { id: "course", teacherId: "owner", status: true, isDelete: false } }];
    };
    prisma.enrollment.findUnique = async () => null;
    const app = express();
    app.use("/uploads/listening", mediaAuth, express.static(dir));
    app.use(errorMiddleware);
    const url = `${await serverFor(t, app)}/uploads/listening/test.mp3`;
    assert.equal((await fetch(url)).status, 401);
    const headers = { cookie: `media_session=${jwt.sign({ id: "student", role: "STUDENT" }, env.JWT_SECRET)}`, range: "bytes=0-99" };
    assert.equal((await fetch(url, { headers })).status, 403);
    isFree = true;
    const response = await fetch(url, { headers });
    assert.equal(response.status, 206);
    assert.match(response.headers.get("content-type"), /audio\/mpeg/);
    assert.equal((await response.arrayBuffer()).byteLength, 100);
});
