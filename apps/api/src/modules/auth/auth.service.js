import jwt from "jsonwebtoken";

import authRepository from "./auth.repository.js";

import { hashPassword, comparePassword } from "../../utils/password.js";

import AppError from "../../utils/appError.js";

import env from "../../config/env.js";
import {
    signMediaToken,
    MEDIA_TOKEN_TTL_SECONDS,
} from "../../utils/mediaToken.js";

const MAX_STUDENT_CODE_ATTEMPTS = 5;

const toSafeUser = (user) => {
    // Không trả password về client
    const { password: _, credentialVersion: _version, ...safeUser } = user;
    return safeUser;
};

const buildStudentCode = (studentCount) =>
    `HS${String(studentCount + 1).padStart(4, "0")}`;

const authService = {
    async register({ name, email, password }) {
        const existingUser = await authRepository.findUserByEmail(email);

        if (existingUser) {
            throw new AppError(
                "Email đã được sử dụng",
                409
            );
        }

        const hashedPassword = await hashPassword(password);

        // Mã học sinh sinh từ số lượng hiện tại nên hai lượt đăng ký đồng thời
        // có thể nhận cùng một mã; thử lại với số đếm mới thay vì lỗi 500.
        for (let attempt = 0; attempt < MAX_STUDENT_CODE_ATTEMPTS; attempt += 1) {
            const studentCount = await authRepository.countStudents();

            try {
                const user = await authRepository.createUser({
                    name: name.trim(),
                    email: email.trim().toLowerCase(),
                    password: hashedPassword,
                    role: "STUDENT",
                    studentCode: buildStudentCode(studentCount),
                });

                return toSafeUser(user);
            } catch (error) {
                if (error?.code !== "P2002") {
                    throw error;
                }

                // Khoá trùng có thể là email do một lượt đăng ký khác vừa tạo.
                if (await authRepository.findUserByEmail(email)) {
                    throw new AppError(
                        "Email đã được sử dụng",
                        409
                    );
                }
            }
        }

        throw new AppError(
            "Không thể tạo mã học sinh. Vui lòng thử lại.",
            409
        );
    },

    async login({ email, password }) {
        const user = await authRepository.findUserByEmail(email);

        if (!user || user.isDelete) {
            throw new AppError(
                "Email hoặc mật khẩu không chính xác.",
                401
            );
        }

        const isPasswordValid = await comparePassword(
            password,
            user.password
        );

        if (!isPasswordValid) {
            throw new AppError(
                "Email hoặc mật khẩu không chính xác.",
                401
            );
        }

        const accessToken = jwt.sign(
            {
                id: user.id,
                role: user.role,
                credentialVersion: user.credentialVersion ?? null,
            },
            env.JWT_SECRET,
            {
                expiresIn: "1h",
            }
        );

        // Không trả password về client
        return {
            user: toSafeUser(user),
            accessToken,
        };
    },

    // Phiên ngắn hạn để thẻ <video> tải học liệu bằng cookie,
    // tránh đặt access token vào URL.
    createMediaSession(user) {
        return {
            token: signMediaToken({
                id: user.id,
                role: user.role,
                credentialVersion: user.credentialVersion ?? null,
            }),
            expiresIn: MEDIA_TOKEN_TTL_SECONDS,
        };
    },
};

export default authService;
