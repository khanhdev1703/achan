// src/modules/enrollments/enrollment.service.js

import enrollmentRepository from "./enrollment.repository.js";
import courseRepository from "../courses/course.repository.js";
import learningRepository from "../learning/learning.repository.js";
import notificationService from "../notifications/notification.service.js";
import AppError from "../../utils/appError.js";

async function requireOwnedCourse(courseId, teacherId) {
    if (!/^[a-f0-9]{24}$/i.test(courseId)) {
        throw new AppError("Mã khóa học không hợp lệ.", 400);
    }
    const course = await courseRepository.findById(courseId);

    if (!course) throw new AppError("Không tìm thấy khóa học.", 404);
    if (course.isDelete) throw new AppError("Khóa học đã bị xóa.", 404);
    if (course.teacherId !== teacherId) {
        throw new AppError("Bạn không có quyền xem học viên của khóa học này.", 403);
    }
}

function summarizeProgress(totalLessons, lessonProgress = []) {
    let completedLessons = 0;
    let lastStudiedAt = null;
    for (const progress of lessonProgress) {
        if (progress.completedAt) completedLessons += 1;
        if (progress.lastAccessedAt && (!lastStudiedAt || progress.lastAccessedAt > lastStudiedAt)) {
            lastStudiedAt = progress.lastAccessedAt;
        }
    }
    return {
        totalLessons,
        completedLessons,
        lastStudiedAt,
        isComplete: totalLessons > 0 && completedLessons === totalLessons,
    };
}

const enrollmentService = {
    async getEnrollmentsByCourse({ courseId, teacherId, includeProgress = false }) {
        await requireOwnedCourse(courseId, teacherId);
        const enrollments = await enrollmentRepository.findByCourseId(courseId);
        if (!includeProgress || !enrollments.length) return enrollments;

        const lessons = await learningRepository.findLessonsByCourseIds([courseId]);
        const progress = await enrollmentRepository.findLessonProgress({
            studentIds: enrollments.map((enrollment) => enrollment.studentId),
            lessonIds: lessons.map((lesson) => lesson.id),
        });
        const progressByStudent = Map.groupBy(progress, (item) => item.studentId);

        return enrollments.map((enrollment) => ({
            ...enrollment,
            progress: summarizeProgress(lessons.length, progressByStudent.get(enrollment.studentId)),
        }));
    },

    async getStudentProgress({ courseId, enrollmentId, teacherId }) {
        if (!/^[a-f0-9]{24}$/i.test(enrollmentId)) {
            throw new AppError("Mã ghi danh không hợp lệ.", 400);
        }
        await requireOwnedCourse(courseId, teacherId);
        const enrollment = await enrollmentRepository.findById(enrollmentId);
        if (!enrollment || enrollment.courseId !== courseId) {
            throw new AppError("Không tìm thấy học viên trong khóa học.", 404);
        }

        const { studentId } = enrollment;
        const [lessons, certificate] = await Promise.all([
            enrollmentRepository.findLessonsWithQuizzes(courseId),
            learningRepository.findCertificate({ studentId, courseId }),
        ]);
        const [progress, attempts] = await Promise.all([
            enrollmentRepository.findLessonProgress({
                studentIds: [studentId],
                lessonIds: lessons.map((lesson) => lesson.id),
            }),
            learningRepository.findQuizAttemptScores({
                studentId,
                quizIds: lessons.flatMap(({ quiz }) => quiz ? [quiz.id] : []),
            }),
        ]);
        const progressByLesson = new Map(progress.map((item) => [item.lessonId, item]));
        const bestScoreByQuiz = new Map();
        for (const { quizId, score } of attempts) {
            const best = bestScoreByQuiz.get(quizId) ?? null;
            bestScoreByQuiz.set(quizId, score === null ? best : Math.max(best ?? score, score));
        }

        return {
            progress: summarizeProgress(lessons.length, progress),
            certificateIssuedAt: certificate?.issuedAt ?? null,
            lessons: lessons.map(({ id, title, quiz }) => {
                const lessonProgress = progressByLesson.get(id);
                const submitted = quiz ? bestScoreByQuiz.has(quiz.id) : false;
                const showQuiz = quiz && (submitted || (quiz.isPublished && quiz._count.questions > 0));
                return {
                    id,
                    title,
                    completedAt: lessonProgress?.completedAt ?? null,
                    lastAccessedAt: lessonProgress?.lastAccessedAt ?? null,
                    quiz: showQuiz ? {
                        title: quiz.title,
                        submitted,
                        bestScore: bestScoreByQuiz.get(quiz.id) ?? null,
                    } : null,
                };
            }),
        };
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
