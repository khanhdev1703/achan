import rateLimit from "express-rate-limit";

// Rate limit chung cho toàn bộ API
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 phút
    max: 200,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Quá nhiều request. Vui lòng thử lại sau.",
    },
});

// Rate limit riêng cho Auth
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 phút
    max: 100,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.",
    },
});

// Password verification endpoints are keyed by authenticated account.
const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Quá nhiều lần thử mật khẩu. Vui lòng thử lại sau 15 phút." },
});

// Upload routes run before the global IP limiter. Count authenticated teachers
// by account so large files and shared school networks do not exhaust it.
const videoUploadLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 600,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Đang tải nhiều phần video. Hệ thống sẽ chờ rồi tiếp tục.", code: "VIDEO_UPLOAD_RATE_LIMIT" },
});

// Only failed authentication/role checks count here; valid uploads do not use
// an IP quota. Keep unauthenticated callers protected before reading chunks.
const videoUploadAuthLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req) => req.user?.role === "TEACHER",
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Quá nhiều yêu cầu upload không hợp lệ. Vui lòng thử lại sau." },
});

const importAuthLimiter = rateLimit({ windowMs: 60_000, limit: 60, skipSuccessfulRequests: true,
    requestWasSuccessful: (req) => req.user?.role === "ADMIN", standardHeaders: "draft-8", legacyHeaders: false });
const importLimiter = rateLimit({ windowMs: 60_000, limit: 600, keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8", legacyHeaders: false,
    message: { success: false, message: "Đang tải nhiều phần sao lưu. Hãy đợi rồi tiếp tục.", code: "IMPORT_RATE_LIMIT" } });

export {
    globalLimiter,
    authLimiter,
    passwordLimiter,
    videoUploadLimiter,
    videoUploadAuthLimiter,
    importAuthLimiter,
    importLimiter,
};
