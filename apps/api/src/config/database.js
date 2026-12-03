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

// Phiên đăng nhập là dữ liệu tạm và mỗi tài khoản chỉ giữ một phiên:
// xoá phiên đã thu hồi/hết hạn và bản ghi trùng, chỉ giữ bản mới nhất.
const normalizeRefreshTokens = async () => {
    await prisma.refreshToken.deleteMany({
        where: {
            OR: [
                { revokedAt: { isSet: true } },
                { expiresAt: { lte: new Date() } },
            ],
        },
    });

    const rows = await prisma.refreshToken.findMany({
        select: { id: true, userId: true },
        orderBy: { createdAt: "desc" },
    });
    const seenUsers = new Set();
    const duplicates = [];

    for (const row of rows) {
        if (seenUsers.has(row.userId)) {
            duplicates.push(row.id);
        } else {
            seenUsers.add(row.userId);
        }
    }

    if (duplicates.length) {
        await prisma.refreshToken.deleteMany({
            where: { id: { in: duplicates } },
        });
    }
};

const connectDatabase = async () => {
    try {
        await prisma.$connect();

        // Thực sự kiểm tra MongoDB
        await prisma.$runCommandRaw({
            ping: 1,
        });

        await normalizeStudyActivityCounters();
        await normalizeRefreshTokens();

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
