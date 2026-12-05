import test from "node:test";
import assert from "node:assert/strict";
import { backupFingerprint, IMPORT_CHUNK_SIZE, uploadBackupImport } from "../src/features/admin/backupImport.js";

const makeFile = () => ({ name: "backup.taz", size: IMPORT_CHUNK_SIZE + 10, lastModified: 123,
    slice: (start, end) => ({ start, end, size: end - start }) });
test("import upload: chia phần 8MB, tiếp tục phần thiếu và không tự hủy dữ liệu khi lỗi mạng", async () => {
    const file = makeFile();
    const calls = [], progress = [];
    const client = { post: async (url) => { calls.push(url); return {}; }, put: async (url, chunk) => calls.push({ url, size: chunk.size }) };
    await uploadBackupImport({ client, file, session: { id: "existing", state: "uploading", fingerprint: backupFingerprint(file), received: [0] }, maxBytes: 20 * 1024 ** 3, onProgress: (value) => progress.push(value) });
    assert.deepEqual(calls, [{ url: "/admin/backups/imports/existing/chunks/1", size: 10 }, "/admin/backups/imports/existing/prepare"]);
    assert.equal(progress.at(-1), 100);
});
test("import upload: retry phần lỗi nhưng giữ phiên trên máy chủ để tải tiếp", async () => {
    const file = makeFile();
    let attempts = 0;
    const client = { post: async () => ({ data: { data: { id: "new" } } }), put: async () => { attempts++; throw new Error("network"); } };
    await assert.rejects(uploadBackupImport({ client, file, maxBytes: 20 * 1024 ** 3, wait: async () => {} }), /network/);
    assert.equal(attempts, 3);
});
test("import upload: không gửi nhầm file khác vào phiên tải dở, chặn file sai định dạng/quá lớn", async () => {
    const file = makeFile();
    const client = { post: async () => { throw new Error("must not call API"); } };
    await assert.rejects(uploadBackupImport({ client, file, session: { state: "uploading", fingerprint: "another" }, maxBytes: file.size }), /đúng file/);
    await assert.rejects(uploadBackupImport({ client, file: { ...file, name: "file.exe" }, maxBytes: file.size }), /Chọn file/);
    await assert.rejects(uploadBackupImport({ client, file, maxBytes: 1 }), /Chọn file/);
});
