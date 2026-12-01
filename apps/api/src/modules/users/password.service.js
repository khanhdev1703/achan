import { randomUUID } from "node:crypto";
import AppError from "../../utils/appError.js";
import {
    comparePassword,
    hashPassword,
    validateCurrentPassword,
    validateNewPassword,
} from "../../utils/password.js";

export const createPasswordService = (db) => ({
    async changePassword(userId, body = {}) {
        const { currentPassword, newPassword, confirmPassword } = body;
        validateCurrentPassword(currentPassword);
        validateNewPassword(newPassword, confirmPassword);
        const password = await hashPassword(newPassword);
        try {
            await db.$transaction(async (tx) => {
                const user = await tx.user.findUnique({
                    where: { id: userId },
                });
                if (!user || user.isDelete)
                    throw new AppError(
                        "Không tìm thấy tài khoản đang hoạt động.",
                        404,
                    );
                if (!(await comparePassword(currentPassword, user.password)))
                    throw new AppError(
                        "Mật khẩu hiện tại không chính xác.",
                        400,
                    );
                if (await comparePassword(newPassword, user.password))
                    throw new AppError(
                        "Mật khẩu mới phải khác mật khẩu hiện tại.",
                        400,
                    );
                await tx.user.update({
                    where: { id: userId },
                    data: { password, credentialVersion: randomUUID() },
                });
                if (["TEACHER", "ADMIN"].includes(user.role)) {
                    await tx.adminAuditLog.create({
                        data: {
                            actorId: user.id,
                            actorName: user.name,
                            entity: "user",
                            entityId: user.id,
                            entityName: user.name,
                            action: "PASSWORD_CHANGE",
                            reason: "Người dùng tự đổi mật khẩu",
                        },
                    });
                }
            });
        } catch (error) {
            if (error.code === "P2034")
                throw new AppError(
                    "Mật khẩu vừa được thay đổi. Vui lòng đăng nhập lại và thử lại.",
                    409,
                );
            throw error;
        }
    },
});
