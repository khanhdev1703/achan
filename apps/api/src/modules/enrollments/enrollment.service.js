// src/modules/enrollments/enrollment.service.js

import enrollmentRepository from "./enrollment.repository.js";
import courseRepository from "../courses/course.repository.js";
import notificationService from "../notifications/notification.service.js";

const enrollmentService = {

    // ==========================================
    // Get students enrolled in a course
    // ==========================================

    async getEnrollmentsByCourse({
        courseId,
        teacherId,
    }) {
        const course =
            await courseRepository.findById(courseId);

        if (!course) {
            const error = new Error(
                "Không tìm thấy khóa học."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.isDelete) {
            const error = new Error(
                "Khóa học đã bị xóa."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.teacherId !== teacherId) {
            const error = new Error(
                "Bạn không có quyền xem danh sách học sinh của khóa học này."
            );
            error.statusCode = 403;
            throw error;
        }

        const enrollments =
            await enrollmentRepository.findByCourseId(
                courseId
            );

        return enrollments;
    },

    // ==========================================
    // Update enrollment expiration
    // ==========================================

    async updateExpiration({
        enrollmentId,
        teacherId,
        durationMonths,
    }) {
        if (
            !Number.isInteger(durationMonths) ||
            durationMonths <= 0
        ) {
            const error = new Error(
                "Thời hạn khóa học không hợp lệ."
            );
            error.statusCode = 400;
            throw error;
        }

        const enrollment =
            await enrollmentRepository.findById(
                enrollmentId
            );

        if (!enrollment) {
            const error = new Error(
                "Không tìm thấy thông tin tham gia khóa học."
            );
            error.statusCode = 404;
            throw error;
        }

        const course =
            await courseRepository.findById(
                enrollment.courseId
            );

        if (!course) {
            const error = new Error(
                "Không tìm thấy khóa học."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.isDelete) {
            const error = new Error(
                "Khóa học đã bị xóa."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.teacherId !== teacherId) {
            const error = new Error(
                "Bạn không có quyền thay đổi thời hạn của học sinh này."
            );
            error.statusCode = 403;
            throw error;
        }

        // Gia hạn cộng dồn từ ngày hết hạn hiện tại;
        // nếu khóa đã hết hạn thì tính lại từ hôm nay.
        const now = new Date();

        const baseDate =
            enrollment.expiresAt > now
                ? new Date(enrollment.expiresAt)
                : now;

        const expiresAt = new Date(baseDate);

        expiresAt.setMonth(
            expiresAt.getMonth() + durationMonths
        );

        const updatedEnrollment =
            await enrollmentRepository.updateById(
                enrollmentId,
                {
                    expiresAt,
                }
            );

        await notificationService.notifyEnrollmentRenewed({
            studentId: enrollment.studentId,
            course,
            enrollment: updatedEnrollment,
        });

        return updatedEnrollment;
    },

    // ==========================================
    // Remove student from course
    // ==========================================

    async removeEnrollment({
        enrollmentId,
        teacherId,
    }) {
        const enrollment =
            await enrollmentRepository.findById(
                enrollmentId
            );

        if (!enrollment) {
            const error = new Error(
                "Không tìm thấy thông tin tham gia khóa học."
            );
            error.statusCode = 404;
            throw error;
        }

        const course =
            await courseRepository.findById(
                enrollment.courseId
            );

        if (!course) {
            const error = new Error(
                "Không tìm thấy khóa học."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.isDelete) {
            const error = new Error(
                "Khóa học đã bị xóa."
            );
            error.statusCode = 404;
            throw error;
        }

        if (course.teacherId !== teacherId) {
            const error = new Error(
                "Bạn không có quyền xóa học sinh khỏi khóa học này."
            );
            error.statusCode = 403;
            throw error;
        }

        const deletedEnrollment =
            await enrollmentRepository.deleteById(
                enrollmentId
            );

        await notificationService.notifyEnrollmentRemoved({
            studentId: enrollment.studentId,
            course,
            enrollmentId,
        });

        return deletedEnrollment;
    },
};

export default enrollmentService;
