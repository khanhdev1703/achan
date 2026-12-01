import fs from "node:fs/promises";
import { Router, raw } from "express";
import authorize from "../../middlewares/authorize.js";
import videoUploads, { VIDEO_CHUNK_SIZE } from "../../utils/videoUploads.js";
import AppError from "../../utils/appError.js";
import lessonRepository from "./lesson.repository.js";
import courseRepository from "../courses/course.repository.js";

export const checkVideoUploadTarget = async (target, teacherId) => {
    if (!target || !["course", "lesson"].includes(target.type) || typeof target.id !== "string" || !target.id) {
        throw new AppError("Bài học hoặc khóa học không hợp lệ.", 400);
    }
    let courseId = target.id;
    if (target.type === "lesson") {
        const lesson = await lessonRepository.findById(target.id);
        if (!lesson) throw new AppError("Không tìm thấy bài học.", 404);
        courseId = lesson.courseId;
    }
    const course = await courseRepository.findById(courseId);
    if (!course || course.isDelete) throw new AppError("Không tìm thấy khóa học.", 404);
    if (course.teacherId !== teacherId) throw new AppError("Bạn không có quyền tải video cho khóa học này.", 403);
};

export const resolveLessonVideo = async (req, target) => {
    const id = req.body?.videoUploadId;
    if (id === undefined) return req.file;
    if (req.file) throw new AppError("Chỉ gửi một video cho mỗi lần lưu bài học.", 400);
    await checkVideoUploadTarget(target, req.user.id);
    return videoUploads.consume({ id, teacherId: req.user.id, target });
};

export const cleanupLessonVideo = async (video) => {
    if (!video?.path) return;
    try {
        await fs.rm(video.path, { force: true });
    } catch (error) {
        console.error("Không thể dọn video tạm:", error);
    }
};

// Authentication is inherited from the lesson router. Check the role before
// reading a chunk body, and bind sessions to both teacher and destination.
const router = Router();
router.use(authorize("TEACHER"));

router.post("/", async (req, res, next) => {
    try {
        await checkVideoUploadTarget(req.body?.target, req.user.id);
        const data = await videoUploads.create({
            teacherId: req.user.id, target: req.body.target,
            name: req.body.name, type: req.body.type, size: req.body.size,
        });
        res.status(201).json({ success: true, data });
    } catch (error) { next(error); }
});

router.put("/:uploadId/chunks/:index", raw({ type: "application/octet-stream", limit: VIDEO_CHUNK_SIZE }), async (req, res, next) => {
    try {
        const data = await videoUploads.putChunk({
            id: req.params.uploadId, teacherId: req.user.id,
            index: /^\d+$/.test(req.params.index) ? Number(req.params.index) : NaN,
            buffer: req.body,
        });
        res.json({ success: true, data });
    } catch (error) { next(error); }
});

router.delete("/:uploadId", async (req, res, next) => {
    try {
        await videoUploads.cancel({ id: req.params.uploadId, teacherId: req.user.id });
        res.sendStatus(204);
    } catch (error) { next(error); }
});

export default router;
