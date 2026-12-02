import test from "node:test";
import assert from "node:assert/strict";

// Bỏ cấu hình từ .env để kiểm tra đúng danh sách mặc định.
process.env.CORS_ORIGINS = "";

const { default: allowedOrigins, isOriginAllowed } = await import(
    "../src/config/cors.js"
);

const request = (host, protocol = "https") => ({
    protocol,
    get(name) {
        return name === "host" ? host : undefined;
    },
});

test("cors: danh sách mặc định không còn wildcard", () => {
    assert.equal(allowedOrigins.includes("*"), false);
});

test("cors: cùng host được phép dù proxy báo scheme khác", () => {
    assert.equal(
        isOriginAllowed(
            "https://stady.io.vn",
            request("stady.io.vn", "http")
        ),
        true
    );
});

test("cors: origin lạ bị từ chối", () => {
    assert.equal(
        isOriginAllowed(
            "https://evil.example",
            request("stady.io.vn", "http")
        ),
        false
    );
});

test("cors: request không có Origin vẫn được xử lý", () => {
    assert.equal(
        isOriginAllowed(undefined, request("stady.io.vn", "http")),
        true
    );
});

test("cors: origin khai báo trong CORS_ORIGINS được phép", () => {
    assert.equal(
        isOriginAllowed(
            "http://localhost:5173",
            request("localhost:5000", "http")
        ),
        true
    );
});
