import userRepository from "./user.repository.js";
import { prisma } from "../../config/database.js";
import { createPasswordService } from "./password.service.js";

import AppError from "../../utils/appError.js";

const userService = {
    // Lấy thông tin user hiện tại
    async getMe(userId) {
        const user = await userRepository.findById(userId);

        if (!user) {
            throw new AppError(
                "Không tìm thấy người dùng",
                404
            );
        }

        const { password: _, credentialVersion: _version, ...safeUser } = user;

        return safeUser;
    },

    // Lấy user theo ID
    async getById(userId) {
        const user = await userRepository.findById(userId);

        if (!user) {
            throw new AppError(
                "Không tìm thấy người dùng",
                404
            );
        }

        const { password: _, credentialVersion: _version, ...safeUser } = user;

        return safeUser;
    },

    // Cập nhật thông tin cá nhân
    async updateMe(userId, data) {

        const user = await userRepository.findById(userId);

        if (!user) {
            throw new AppError(
                "Không tìm thấy người dùng",
                404
            );
        }

        const updateData = {};

        if (data.name !== undefined) {
            const trimmedName = data.name.trim();

            if (!trimmedName) {
                throw new AppError(
                    "Họ tên không được để trống",
                    400
                );
            }

            updateData.name = trimmedName;
        }

        if (data.avatar !== undefined) {
            if (typeof data.avatar !== "string" || !data.avatar.trim()) {
                throw new AppError(
                    "Avatar không hợp lệ",
                    400
                );
            }

            updateData.avatar = data.avatar.trim();
        }

        const updatedUser = await userRepository.update(
            userId,
            updateData
        );

        const { password: _, credentialVersion: _version, ...safeUser } = updatedUser;

        return safeUser;
    },

    // Reused by all roles; validates credentials and revokes existing sessions.
    changePassword: createPasswordService(prisma).changePassword,

    // Soft delete user
    async delete(userId) {
        const user = await userRepository.findById(userId);

        if (!user) {
            throw new AppError(
                "Không tìm thấy người dùng",
                404
            );
        }

        if (user.role === "ADMIN") {
            throw new AppError("Không thể tự xoá tài khoản quản trị đang đăng nhập.", 400);
        }
        await userRepository.softDelete(userId);
    },

    // Khôi phục user
    async restore(userId) {
        const user =
            await userRepository.findByIdIncludeDeleted(userId);

        if (!user) {
            throw new AppError(
                "Không tìm thấy người dùng",
                404
            );
        }

        if (!user.isDelete) {
            throw new AppError(
                "Tài khoản đang hoạt động",
                400
            );
        }

        await userRepository.restore(userId);
    },
};

export default userService;
