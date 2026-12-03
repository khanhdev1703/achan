import { Router } from "express";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";
import { imageUpload, videoUpload } from "../../middlewares/upload.js";

import lessonController from "./lesson.controller.js";

const router = Router();

router.use(auth);

// ==========================================
// Lesson
// ==========================================

// Tạo lesson cho course
// POST /lesson/course/:courseId
router.post(
    "/course/:courseId",
    authorize("TEACHER"),
    videoUpload.single("video"),
    lessonController.createLesson
);

// Lấy danh sách lesson của course
// GET /lesson/course/:courseId
router.get(
    "/course/:courseId",
    lessonController.getLessonsByCourse
);

// Lấy chi tiết lesson
// GET /lesson/:id
router.get(
    "/:id",
    lessonController.getLessonById
);

router.put(
    "/:id/vocabulary",
    authorize("TEACHER"),
    lessonController.updateVocabulary
);

// Ảnh mẫu câu của bài học
router.post(
    "/:id/sentence-patterns",
    authorize("TEACHER"),
    imageUpload.array("images", 10),
    lessonController.addSentencePatterns
);

router.put(
    "/:id/sentence-patterns/order",
    authorize("TEACHER"),
    lessonController.reorderSentencePatterns
);

router.delete(
    "/:id/sentence-patterns/:patternId",
    authorize("TEACHER"),
    lessonController.deleteSentencePattern
);

// Cập nhật lesson
// PUT /lesson/:id
router.put(
    "/:id",
    authorize("TEACHER"),
    videoUpload.single("video"),
    lessonController.updateLesson
);

// Xóa bài học và dữ liệu liên quan
// DELETE /lesson/:id
router.delete(
    "/:id",
    authorize("TEACHER"),
    lessonController.deleteLesson
);

// Di chuyển lesson
// PUT /lesson/:id/move
router.put(
    "/:id/move",
    authorize("TEACHER"),
    lessonController.moveLesson
);

export default router;
