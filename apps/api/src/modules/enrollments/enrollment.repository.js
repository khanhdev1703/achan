// src/modules/enrollments/enrollment.repository.js

import { prisma } from "../../config/database.js";

const enrollmentRepository = {
    // ==========================================
    // Find enrollment by ID
    // ==========================================

    async findById(id) {
        return prisma.enrollment.findUnique({
            where: {
                id,
            },
        });
    },

    // ==========================================
    // Get all enrollments of a course
    // ==========================================

    async findByCourseId(courseId) {
        return prisma.enrollment.findMany({
            where: {
                courseId,
            },
            include: {
                student: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        avatar: true,
                        studentCode: true,
                    },
                },
            },
            orderBy: {
                enrolledAt: "desc",
            },
        });
    },

    async findLessonProgress({ studentIds, lessonIds }) {
        if (!studentIds.length || !lessonIds.length) return [];

        return prisma.lessonProgress.findMany({
            where: {
                studentId: { in: studentIds },
                lessonId: { in: lessonIds },
            },
            select: {
                studentId: true,
                lessonId: true,
                completedAt: true,
                lastAccessedAt: true,
            },
        });
    },

    async findLessonsWithQuizzes(courseId) {
        return prisma.lesson.findMany({
            where: { courseId },
            orderBy: { order: "asc" },
            select: {
                id: true,
                title: true,
                quiz: {
                    select: {
                        id: true,
                        title: true,
                        isPublished: true,
                        _count: { select: { questions: true } },
                    },
                },
            },
        });
    },

    // ==========================================
    // Create enrollment
    // ==========================================

    async create(data) {
        return prisma.enrollment.create({
            data,
        });
    },

    // ==========================================
    // Update enrollment
    // ==========================================

    async updateById(id, data) {
        return prisma.enrollment.update({
            where: {
                id,
            },
            data,
        });
    },

    // ==========================================
    // Delete enrollment
    // ==========================================

    async deleteById(id) {
        return prisma.enrollment.delete({
            where: {
                id,
            },
        });
    },

    // ==========================================
    // Count enrollments of a course
    // ==========================================

    async countByCourseId(courseId) {
        return prisma.enrollment.count({
            where: {
                courseId,
            },
        });
    },

    // ==========================================
    // Count enrollments of a student
    // ==========================================

    async countByStudentId(studentId) {
        return prisma.enrollment.count({
            where: {
                studentId,
            },
        });
    },
};

export default enrollmentRepository;
