import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// MongoDB `db push` thêm field mới dưới dạng null cho document cũ,
// còn $inc của Mongo không cộng được trên null. Chuẩn hoá một lần
// mỗi lần khởi động để các bộ đếm theo ngày luôn là số.
const normalizeStudyActivityCounters = async () => {
    await prisma.$runCommandRaw({
        update: "StudyActivity",
        updates: [
            {
                q: { studySeconds: null },
                u: { $set: { studySeconds: 0 } },
                multi: true,
            },
            {
                q: { completedLessons: null },
                u: { $set: { completedLessons: 0 } },
                multi: true,
            },
            {
                q: { quizSubmissions: null },
                u: { $set: { quizSubmissions: 0 } },
                multi: true,
            },
        ],
    });
};

const connectDatabase = async () => {
    try {
        await prisma.$connect();

        // Thực sự kiểm tra MongoDB
        await prisma.$runCommandRaw({
            ping: 1,
        });

        await normalizeStudyActivityCounters();

        console.log("✅ MongoDB connected successfully");
    } catch (error) {
        console.error(
            "❌ MongoDB connection failed"
        );

        console.error(error);

        throw error;
    }
};

const disconnectDatabase = async () => {
    try {
        await prisma.$disconnect();
        console.log("✅ MongoDB disconnected");
    } catch (error) {
        console.error("❌ MongoDB disconnect failed");
    }
};

export {
    prisma,
    connectDatabase,
    disconnectDatabase,
};
