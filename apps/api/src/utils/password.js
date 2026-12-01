import bcrypt from "bcrypt";
import AppError from "./appError.js";
import { createHash } from "node:crypto";

const SALT_ROUNDS = 10;
const LONG_PASSWORD_PREFIX = "bcrypt-sha256$";
const digestPassword = (password) =>
    createHash("sha256").update(password, "utf8").digest("base64");

const hashPassword = async (password) => {
    // Tag longer passwords to authenticate the entire value, avoiding bcrypt's
    // 72-byte truncation. Existing bcrypt hashes remain valid.
    if (Buffer.byteLength(password, "utf8") > 72) {
        return (
            LONG_PASSWORD_PREFIX +
            (await bcrypt.hash(digestPassword(password), SALT_ROUNDS))
        );
    }
    return bcrypt.hash(password, SALT_ROUNDS);
};

const comparePassword = async (password, hashedPassword) => {
    if (hashedPassword.startsWith(LONG_PASSWORD_PREFIX)) {
        return bcrypt.compare(
            digestPassword(password),
            hashedPassword.slice(LONG_PASSWORD_PREFIX.length),
        );
    }
    return bcrypt.compare(password, hashedPassword);
};

const validateNewPassword = (newPassword, confirmPassword) => {
    if (typeof newPassword !== "string" || !newPassword.length) {
        throw new AppError("Vui lòng nhập mật khẩu mới.", 400);
    }
    if (/\s/u.test(newPassword)) {
        throw new AppError(
            "Mật khẩu không được chứa dấu cách hoặc ký tự khoảng trắng.",
            400,
        );
    }
    if (newPassword !== confirmPassword) {
        throw new AppError("Mật khẩu xác nhận không khớp.", 400);
    }
};

const validateCurrentPassword = (currentPassword) => {
    if (typeof currentPassword !== "string" || !currentPassword) {
        throw new AppError("Vui lòng nhập mật khẩu hiện tại.", 400);
    }
};

const hasCurrentCredentials = (token, user) =>
    (token.credentialVersion ?? null) === (user.credentialVersion ?? null);

export {
    hashPassword,
    comparePassword,
    validateNewPassword,
    validateCurrentPassword,
    hasCurrentCredentials,
};
