// src/modules/enrollments/enrollment.controller.js

import enrollmentService from "./enrollment.service.js";

const enrollmentController = {
    // ==========================================
    // TEACHER
    // Get enrollments by course
    // GET /enrollment/course/:courseId
    // ==========================================
    async getEnrollmentsByCourse(req, res, next) {
        try {
            const { courseId } = req.params;
            const teacherId = req.user.id;

            const enrollments =
                await enrollmentService.getEnrollmentsByCourse({
                    courseId,
                    teacherId,
                    includeProgress: req.query.includeProgress === "true",
                });

            return res.status(200).json({
                success: true,
                message: "Lấy danh sách học sinh thành công.",
                data: enrollments,
            });
        } catch (error) {
            next(error);
        }
    },

    async getStudentProgress(req, res, next) {
        try {
            const { courseId, enrollmentId } = req.params;
            const data = await enrollmentService.getStudentProgress({
                courseId,
                enrollmentId,
                teacherId: req.user.id,
            });
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    },

    // ==========================================
    // TEACHER
    // Extend enrollment expiration
    // PATCH /enrollment/:enrollmentId/expiration
    // ==========================================
    async updateExpiration(req, res, next) {
        try {
            const { enrollmentId } = req.params;
            const { durationMonths } = req.body;
            const teacherId = req.user.id;

            const enrollment =
                await enrollmentService.updateExpiration({
                    enrollmentId,
                    teacherId,
                    durationMonths: Number(durationMonths),
                });

            return res.status(200).json({
                success: true,
                message: "Gia hạn khóa học thành công.",
                data: enrollment,
            });
        } catch (error) {
            next(error);
        }
    },

    // ==========================================
    // TEACHER
    // Remove student from course
    // DELETE /enrollment/:enrollmentId
    // ==========================================
    async removeEnrollment(req, res, next) {
        try {
            const { enrollmentId } = req.params;
            const teacherId = req.user.id;

            const enrollment =
                await enrollmentService.removeEnrollment({
                    enrollmentId,
                    teacherId,
                });

            return res.status(200).json({
                success: true,
                message: "Xóa học sinh khỏi khóa học thành công.",
                data: enrollment,
            });
        } catch (error) {
            next(error);
        }
    },
};

export default enrollmentController;
