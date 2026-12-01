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

export {
    globalLimiter,
    authLimiter,
    passwordLimiter,
};
