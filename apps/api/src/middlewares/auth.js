import jwt from "jsonwebtoken";

import env from "../config/env.js";
import { prisma } from "../config/database.js";
import AppError from "../utils/appError.js";
import { isMediaToken } from "../utils/mediaToken.js";
import { hasCurrentCredentials } from "../utils/password.js";

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Chỉ lỗi mang mã này mới là lệnh đăng xuất mà client phải tuân theo;
// các lỗi mạng / lỗi máy chủ không được xoá phiên đăng nhập.
export const SESSION_INVALID_CODE = "AUTH_SESSION_INVALID";

const auth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Không có Authorization header
        if (!authHeader) {
            throw new AppError(
                "Vui lòng đăng nhập để tiếp tục.",
                401,
                SESSION_INVALID_CODE
            );
        }

        // Kiểm tra format: Bearer <token>
        const [type, token] = authHeader.split(" ");

        if (type !== "Bearer" || !token) {
            throw new AppError(
                "Authorization token không hợp lệ.",
                401,
                SESSION_INVALID_CODE
            );
        }

        // Verify JWT
        const decoded = jwt.verify(
            token,
            env.JWT_SECRET
        );

        // Token cấp cho học liệu chỉ dùng ở /uploads,
        // không thay thế được access token của API.
        if (isMediaToken(decoded)) {
            throw new AppError(
                "Token không hợp lệ hoặc đã hết hạn.",
                401,
                SESSION_INVALID_CODE
            );
        }

        // Token cũ của tài khoản đã bị xoá mềm cũng không được dùng tiếp.
        if (OBJECT_ID_PATTERN.test(decoded.id)) {
            const user = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: {
                    id: true,
                    role: true,
                    isDelete: true,
                    credentialVersion: true,
                },
            });

            if (!user || user.isDelete) {
                throw new AppError(
                    "Tài khoản không còn khả dụng.",
                    401,
                    SESSION_INVALID_CODE
                );
            }

            if (!hasCurrentCredentials(decoded, user)) {
                throw new AppError("Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.", 401, SESSION_INVALID_CODE);
            }

            decoded.role = user.role;
        }

        // Lưu thông tin user vào request
        req.user = decoded;

        next();
    } catch (error) {
        // Nếu đã là AppError thì giữ nguyên
        if (error instanceof AppError) {
            return next(error);
        }

        // Lỗi từ jwt.verify()
        return next(
            new AppError(
                "Token không hợp lệ hoặc đã hết hạn.",
                401,
                SESSION_INVALID_CODE
            )
        );
    }
};

export default auth;
