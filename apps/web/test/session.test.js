import test from "node:test";
import assert from "node:assert/strict";

import {
    SESSION_INVALID_CODE,
    getRequestAccessToken,
    isSessionInvalidError,
    shouldLogoutSession,
} from "../src/lib/session.js";

const CURRENT_TOKEN = "token-hien-tai";

const requestWith = (token) => ({
    config: { headers: { Authorization: `Bearer ${token}` } },
});

const sessionInvalidError = (token = CURRENT_TOKEN) => ({
    ...requestWith(token),
    response: {
        status: 401,
        data: { success: false, code: SESSION_INVALID_CODE },
    },
});

test("mất mạng không đăng xuất", () => {
    const error = {
        ...requestWith(CURRENT_TOKEN),
        message: "Network Error",
    };

    assert.equal(isSessionInvalidError(error), false);
    assert.equal(shouldLogoutSession(error, CURRENT_TOKEN), false);
});

test("401 khi sai mật khẩu đăng nhập không đăng xuất", () => {
    const error = {
        response: {
            status: 401,
            data: { success: false, message: "Email hoặc mật khẩu không chính xác." },
        },
    };

    assert.equal(shouldLogoutSession(error, CURRENT_TOKEN), false);
});

test("lỗi máy chủ 500 không đăng xuất", () => {
    const error = {
        ...requestWith(CURRENT_TOKEN),
        response: {
            status: 500,
            data: { success: false, message: "Đã xảy ra lỗi máy chủ" },
        },
    };

    assert.equal(shouldLogoutSession(error, CURRENT_TOKEN), false);
});

test("server báo phiên hết hiệu lực thì đăng xuất", () => {
    assert.equal(
        isSessionInvalidError(sessionInvalidError()),
        true
    );
    assert.equal(
        shouldLogoutSession(sessionInvalidError(), CURRENT_TOKEN),
        true
    );
});

test("401 của request cũ không xoá phiên mới", () => {
    const error = sessionInvalidError("token-cu");

    assert.equal(shouldLogoutSession(error, CURRENT_TOKEN), false);
});

test("không có token hiện tại thì không đăng xuất", () => {
    assert.equal(
        shouldLogoutSession(sessionInvalidError(), null),
        false
    );
});

test("getRequestAccessToken đọc header kiểu axios và kiểu Headers", () => {
    assert.equal(
        getRequestAccessToken(requestWith(CURRENT_TOKEN).config),
        CURRENT_TOKEN
    );
    assert.equal(
        getRequestAccessToken({
            headers: {
                get: (name) =>
                    name === "Authorization"
                        ? `Bearer ${CURRENT_TOKEN}`
                        : undefined,
            },
        }),
        CURRENT_TOKEN
    );
    assert.equal(getRequestAccessToken({ headers: {} }), null);
});
