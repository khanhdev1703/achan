import { Router, raw } from "express";
import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";
import { videoUploadLimiter, videoUploadAuthLimiter } from "../../middlewares/rateLimiter.js";
import videoUploads, { VIDEO_CHUNK_SIZE } from "../../utils/videoUploads.js";
import AppError from "../../utils/appError.js";
import { checkVideoUploadTarget } from "./lessonVideoFiles.js";
import lessonController from "./lesson.controller.js";

// Mounted before the global limiter in app.js. Authenticate and check the role
// before applying account limits or reading any chunk body.
const router = Router();
router.use(videoUploadAuthLimiter, auth, authorize("TEACHER"), videoUploadLimiter);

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

router.post("/:uploadId/complete", async (req, res, next) => {
    const { target, title, description, isFree } = req.body || {};
    if (!target || !["course", "lesson"].includes(target.type) || typeof target.id !== "string" || !target.id) {
        return next(new AppError("Bài học hoặc khóa học không hợp lệ.", 400));
    }
    req.body = { title, description, isFree, videoUploadId: req.params.uploadId };
    if (target.type === "course") {
        req.params.courseId = target.id;
        return lessonController.createLesson(req, res, next);
    }
    req.params.id = target.id;
    return lessonController.updateLesson(req, res, next);
});

router.delete("/:uploadId", async (req, res, next) => {
    try {
        await videoUploads.cancel({ id: req.params.uploadId, teacherId: req.user.id });
        res.sendStatus(204);
    } catch (error) { next(error); }
});

export default router;
