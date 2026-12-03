import jwt from "jsonwebtoken";

import authRepository from "./auth.repository.js";

import { hashPassword, comparePassword } from "../../utils/password.js";

import AppError from "../../utils/appError.js";

import env from "../../config/env.js";
import {
    signMediaToken,
    MEDIA_TOKEN_TTL_SECONDS,
} from "../../utils/mediaToken.js";
import {
    createRefreshTokenValue,
    hashRefreshToken,
    REFRESH_TOKEN_TTL_SECONDS,
} from "../../utils/refreshToken.js";
import { SESSION_INVALID_CODE } from "../../middlewares/auth.js";

const MAX_STUDENT_CODE_ATTEMPTS = 5;
const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

const invalidSessionError = () =>
    new AppError(
        "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        401,
        SESSION_INVALID_CODE
    );

const signAccessToken = (user) =>
    jwt.sign(
        {
            id: user.id,
            role: user.role,
            credentialVersion: user.credentialVersion ?? null,
        },
        env.JWT_SECRET,
        {
            expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        }
    );

const sessionPayload = (user, refreshToken) => ({
    accessToken: signAccessToken(user),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken,
    refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
});

// Mỗi tài khoản chỉ giữ một phiên: đăng nhập mới thay hẳn phiên cũ.
const createSession = async (user) => {
    await authRepository.deleteRefreshTokensForUser(user.id);

    const refreshToken = createRefreshTokenValue();

    await authRepository.createRefreshToken({
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        credentialVersion: user.credentialVersion ?? null,
        expiresAt: new Date(
            Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000
        ),
    });

    return sessionPayload(user, refreshToken);
};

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

        // Không trả password về client
        return {
            user: toSafeUser(user),
            ...(await createSession(user)),
        };
    },

    // Đổi refresh token lấy access token mới. Token gửi lên bị thu hồi
    // ngay khi dùng, nên mỗi refresh token chỉ đổi được một lần.
    async refresh(refreshToken) {
        if (!refreshToken) {
            throw invalidSessionError();
        }

        const record = await authRepository.findRefreshToken(
            hashRefreshToken(refreshToken)
        );

        if (!record) {
            throw invalidSessionError();
        }

        // Bản ghi cũ còn sót cờ thu hồi (dữ liệu trước khi đổi mô hình):
        // xoá hẳn và coi như phiên không hợp lệ.
        if (record.revokedAt) {
            await authRepository.deleteRefreshTokenByHash(
                record.tokenHash
            );
            throw invalidSessionError();
        }

        if (record.expiresAt <= new Date()) {
            await authRepository.deleteRefreshTokenByHash(
                record.tokenHash
            );
            throw invalidSessionError();
        }

        const user = record.user;

        if (
            !user ||
            user.isDelete ||
            (record.credentialVersion ?? null) !==
            (user.credentialVersion ?? null)
        ) {
            await authRepository.deleteRefreshTokenByHash(
                record.tokenHash
            );
            throw invalidSessionError();
        }

        const nextRefreshToken = createRefreshTokenValue();

        try {
            await authRepository.rotateRefreshToken(record.id, {
                tokenHash: hashRefreshToken(nextRefreshToken),
                credentialVersion: user.credentialVersion ?? null,
                expiresAt: new Date(
                    Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000
                ),
            });
        } catch (error) {
            // Phiên vừa bị đăng nhập ở nơi khác thay thế/xoá.
            if (error?.code === "P2025") {
                throw invalidSessionError();
            }
            throw error;
        }

        return {
            user: toSafeUser(user),
            ...sessionPayload(user, nextRefreshToken),
        };
    },

    async logout(refreshToken) {
        if (!refreshToken) {
            return;
        }

        await authRepository.deleteRefreshTokenByHash(
            hashRefreshToken(refreshToken)
        );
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
