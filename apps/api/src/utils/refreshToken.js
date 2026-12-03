import { createHash, randomBytes } from "node:crypto";

import env from "../config/env.js";
import { getCookie } from "./cookies.js";

export const REFRESH_COOKIE_NAME = "refresh_token";

// Cookie chỉ đi tới endpoint auth, không gửi kèm mọi request API.
export const REFRESH_COOKIE_PATH = "/api/auth";

export const REFRESH_TOKEN_TTL_SECONDS =
    env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;

// Token gốc chỉ nằm trong cookie httpOnly; DB giữ hash SHA-256 để lộ DB
// cũng không dùng lại được token.
export const createRefreshTokenValue = () =>
    randomBytes(48).toString("base64url");

export const hashRefreshToken = (value) =>
    createHash("sha256").update(value).digest("hex");

export const getRefreshTokenFromRequest = (req) =>
    getCookie(req.headers?.cookie, REFRESH_COOKIE_NAME);

export const refreshCookieOptions = (req) => ({
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
});

export const clearedRefreshCookieOptions = (req) => ({
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure,
    path: REFRESH_COOKIE_PATH,
});
