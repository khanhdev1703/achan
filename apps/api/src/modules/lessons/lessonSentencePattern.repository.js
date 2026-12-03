import { prisma } from "../../config/database.js";

const lessonSentencePatternRepository = {
    async findByLessonId(lessonId) {
        return prisma.lessonSentencePattern.findMany({
            where: {
                lessonId,
            },
            orderBy: {
                order: "asc",
            },
        });
    },

    async countByLessonId(lessonId) {
        return prisma.lessonSentencePattern.count({
            where: {
                lessonId,
            },
        });
    },

    async findById(patternId) {
        return prisma.lessonSentencePattern.findUnique({
            where: {
                id: patternId,
            },
        });
    },

    async createMany(entries) {
        return prisma.$transaction(
            entries.map((entry) =>
                prisma.lessonSentencePattern.create({
                    data: entry,
                })
            )
        );
    },

    async deleteById(patternId) {
        return prisma.lessonSentencePattern.delete({
            where: {
                id: patternId,
            },
        });
    },

    async updateOrders(entries) {
        return prisma.$transaction(
            entries.map(({ id, order }) =>
                prisma.lessonSentencePattern.update({
                    where: { id },
                    data: { order },
                })
            )
        );
    },
};

export default lessonSentencePatternRepository;
