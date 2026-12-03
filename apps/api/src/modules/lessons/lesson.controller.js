// src/modules/lesson/lesson.controller.js

import lessonService from "./lesson.service.js";
import lessonSentencePatternService from "./lessonSentencePattern.service.js";
import { resolveLessonVideo, cleanupLessonVideo } from "./lessonVideoFiles.js";

const lessonController = {
    async addSentencePatterns(req, res, next) {
        try {
            const sentencePatterns =
                await lessonSentencePatternService.addSentencePatterns({
                    lessonId: req.params.id,
                    teacherId: req.user.id,
                    files: req.files,
                });

            res.status(201).json({
                success: true,
                message: "Đã thêm ảnh mẫu câu.",
                data: {
                    id: req.params.id,
                    sentencePatterns,
                },
            });
        } catch (error) {
            next(error);
        }
    },

    async deleteSentencePattern(req, res, next) {
        try {
            const sentencePatterns =
                await lessonSentencePatternService.deleteSentencePattern({
                    lessonId: req.params.id,
                    teacherId: req.user.id,
                    patternId: req.params.patternId,
                });

            res.status(200).json({
                success: true,
                message: "Đã xóa ảnh mẫu câu.",
                data: {
                    id: req.params.id,
                    sentencePatterns,
                },
            });
        } catch (error) {
            next(error);
        }
    },

    async reorderSentencePatterns(req, res, next) {
        try {
            const sentencePatterns =
                await lessonSentencePatternService.reorderSentencePatterns({
                    lessonId: req.params.id,
                    teacherId: req.user.id,
                    ids: req.body?.ids,
                });

            res.status(200).json({
                success: true,
                message: "Đã sắp xếp ảnh mẫu câu.",
                data: {
                    id: req.params.id,
                    sentencePatterns,
                },
            });
        } catch (error) {
            next(error);
        }
    },

    async updateVocabulary(req, res, next) {
        try {
            const lesson = await lessonService.updateVocabulary({
                lessonId: req.params.id,
                teacherId: req.user.id,
                vocabulary: req.body.vocabulary,
            });
            res.json({
                success: true,
                message: "Đã lưu từ vựng bài học.",
                data: { id: lesson.id, vocabulary: lesson.vocabulary },
            });
        } catch (error) {
            next(error);
        }
    },
    // ==========================================
    // Create lesson
    // POST /course/:courseId
    // ==========================================
    async createLesson(req, res, next) {
        let video = req.file;
        try {
            video = await resolveLessonVideo(req, { type: "course", id: req.params.courseId });
            const {
                title,
                description,
                isFree,
            } = req.body;

            const lesson = await lessonService.createLesson({
                courseId: req.params.courseId,
                teacherId: req.user.id,

                title,
                description,
                isFree,

                // Multer xử lý video.
                // Service sẽ xử lý upload và duration.
                video,
            });

            res.status(201).json({
                success: true,
                message: "Tạo bài học thành công.",
                data: lesson,
            });
        } catch (error) {
            next(error);
        } finally {
            await cleanupLessonVideo(video);
        }
    },

    // ==========================================
    // Get lessons by course
    // GET /course/:courseId
    // ==========================================
    async getLessonsByCourse(req, res, next) {
        try {
            const lessons =
                await lessonService.getLessonsByCourse({
                    courseId: req.params.courseId,
                    userId: req.user.id,
                    role: req.user.role,
                });

            res.status(200).json({
                success: true,
                message: "Lấy danh sách bài học thành công.",
                data: lessons,
            });
        } catch (error) {
            next(error);
        }
    },

    // ==========================================
    // Get lesson by id
    // GET /:id
    // ==========================================
    async getLessonById(req, res, next) {
        try {
            const lesson =
                await lessonService.getLessonById({
                    lessonId: req.params.id,
                    userId: req.user.id,
                    role: req.user.role,
                });

            res.status(200).json({
                success: true,
                message: "Lấy thông tin bài học thành công.",
                data: lesson,
            });
        } catch (error) {
            next(error);
        }
    },

    // ==========================================
    // Update lesson
    // PUT /:id
    // ==========================================
    async updateLesson(req, res, next) {
        let video = req.file;
        try {
            video = await resolveLessonVideo(req, { type: "lesson", id: req.params.id });
            const {
                title,
                description,
                isFree,
            } = req.body;

            const lesson =
                await lessonService.updateLesson({
                    lessonId: req.params.id,
                    teacherId: req.user.id,

                    title,
                    description,
                    isFree,

                    // Nếu có video mới:
                    // service sẽ upload và tính lại duration.
                    video,
                });

            res.status(200).json({
                success: true,
                message: "Cập nhật bài học thành công.",
                data: lesson,
            });
        } catch (error) {
            next(error);
        } finally {
            await cleanupLessonVideo(video);
        }
    },

    // ==========================================
    // Delete lesson
    // DELETE /:id
    //
    // Lesson hiện tại không có isDelete,
    // nên đây là hard delete.
    // ==========================================
    async deleteLesson(req, res, next) {
        try {
            await lessonService.deleteLesson({
                lessonId: req.params.id,
                teacherId: req.user.id,
            });

            res.status(200).json({
                success: true,
                message: "Xóa bài học thành công.",
            });
        } catch (error) {
            next(error);
        }
    },

    // ==========================================
    // Move lesson
    // PUT /:id/move
    // ==========================================
    async moveLesson(req, res, next) {
        try {
            const { direction } = req.body;

            const lesson =
                await lessonService.moveLesson({
                    lessonId: req.params.id,
                    teacherId: req.user.id,
                    direction,
                });

            res.status(200).json({
                success: true,
                message:
                    direction === "up"
                        ? "Di chuyển bài học lên thành công."
                        : "Di chuyển bài học xuống thành công.",
                data: lesson,
            });
        } catch (error) {
            next(error);
        }
    },

};

export default lessonController;
