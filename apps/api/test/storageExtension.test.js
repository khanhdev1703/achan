import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";

const { default: storage } = await import(
    "../src/utils/storage/local.storage.js"
);

const folder = `test-uploads-${process.pid}`;
const directory = path.join(process.cwd(), "uploads", folder);

after(() => fs.rm(directory, { recursive: true, force: true }));

test("storage: phần mở rộng lấy từ MIME, không lấy từ tên tệp client gửi", async () => {
    const uploaded = await storage.upload(
        {
            buffer: Buffer.from("không phải ảnh thật"),
            originalname: "x.html",
            mimetype: "image/png",
        },
        folder
    );

    assert.equal(path.extname(uploaded.filename), ".png");
    assert.equal(uploaded.url, `/uploads/${folder}/${uploaded.filename}`);

    await fs.access(uploaded.path);
});

test("storage: video khai báo mp4 nhưng tên tệp .html vẫn lưu thành .mp4", async () => {
    const uploaded = await storage.upload(
        {
            buffer: Buffer.from("video"),
            originalname: "clip.html",
            mimetype: "video/mp4",
        },
        folder
    );

    assert.equal(path.extname(uploaded.filename), ".mp4");
});

test("storage: từ chối MIME không nằm trong danh sách cho phép", async () => {
    await assert.rejects(
        () =>
            storage.upload(
                {
                    buffer: Buffer.from("<script>alert(1)</script>"),
                    originalname: "payload.html",
                    mimetype: "text/html",
                },
                folder
            ),
        (error) => error.statusCode === 400
    );
});
