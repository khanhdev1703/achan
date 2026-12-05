import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createBackup, databaseName, restoreBackup, runMongoTool, verifyBackup } from "../src/backup/backup.js";

const sourceUri = "mongodb://user:secret@host1:27017,host2:27017/achan_old?replicaSet=rs0";
const targetUri = "mongodb://localhost/achan_new";
const inventory = [{ name: "Course", count: 1 }, { name: "User", count: 2 }];

async function fixture(t) {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-backup-test-"));
    t.after(async () => {
        assert.ok(path.basename(root).startsWith("achan-backup-test-"));
        await fs.rm(root, { recursive: true, force: true });
    });
    const apiRoot = path.join(root, "source");
    const target = path.join(root, "target");
    const output = path.join(root, "bundle");
    for (const api of [apiRoot, target]) {
        await fs.mkdir(path.join(api, "prisma"), { recursive: true });
        await fs.mkdir(path.join(api, "uploads/lessons"), { recursive: true });
        await fs.writeFile(path.join(api, "prisma/schema.prisma"), "model User {\n id String\n}\n");
    }
    await fs.writeFile(path.join(apiRoot, "uploads/lessons/video.mp4"), Buffer.from([0, 255, 1, 2, 3]));
    await fs.mkdir(path.join(apiRoot, "uploads/documents"));
    await fs.writeFile(path.join(apiRoot, "uploads/documents/Bài học tiếng Lào.pdf"), "ສະບາຍດີ — xin chào");
    let restored = false;
    let sourceClosed = false;
    let targetClosed = false;
    const calls = [];
    const runTool = async (tool, args, uri) => {
        calls.push({ tool, args, uri });
        if (tool === "mongodump") await fs.writeFile(args.find((arg) => arg.startsWith("--archive=")).slice(10), "fake-binary-bson");
        if (tool === "mongorestore" && !args.includes("--dryRun")) restored = true;
    };
    const create = (options = {}) => createBackup({
        apiRoot, output, uri: sourceUri, offline: true, runTool,
        connect: async () => ({ inventory: async () => inventory, close: async () => { sourceClosed = true; } }), ...options,
    });
    const restore = (options = {}) => restoreBackup({
        apiRoot: target, source: output, uri: targetUri, offline: true, confirmDatabase: "achan_new", runTool,
        connect: async () => ({ inventory: async () => restored ? inventory : [], close: async () => { targetClosed = true; } }), ...options,
    });
    return { root, apiRoot, target, output, calls, create, restore, sourceClosed: () => sourceClosed, targetClosed: () => targetClosed };
}

test("backup: nhận MongoDB Atlas và URI nhiều host; từ chối database hệ thống hoặc namespace pattern", () => {
    assert.equal(databaseName(sourceUri), "achan_old");
    assert.equal(databaseName("mongodb+srv://u:p@cluster.example/achan?retryWrites=true"), "achan");
    for (const uri of ["", "mongodb://host", "mongodb://host/", "mongodb://host/admin", "mongodb://host/local", "mongodb://host/config", "mongodb://host/test.*", "mongodb://host/test%2Fother", "mongodb://host/test%00", "mongodb://host/test#fragment"]) {
        assert.throws(() => databaseName(uri));
    }
});

test("backup: xuất đủ tệp nhị phân/Unicode, không kèm .env và có thể kiểm tra không cần DB", async (t) => {
    const f = await fixture(t);
    await fs.writeFile(path.join(f.apiRoot, ".env"), "DATABASE_URL=secret");
    const manifest = await f.create();
    assert.equal(f.sourceClosed(), true);
    assert.equal(manifest.database, "achan_old");
    assert.deepEqual(manifest.collections, inventory);
    assert.equal(manifest.files.length, 3);
    assert.deepEqual(await verifyBackup(f.output), manifest);
    assert.ok(!JSON.stringify(manifest).includes("secret"));
    assert.ok(f.calls[0].args.includes("--db=achan_old"));
    assert.ok(f.calls[0].args.includes("--gzip"));
    await assert.rejects(fs.access(path.join(f.output, ".env")));
});

test("restore: đổi database và đối chiếu dữ liệu, không dùng --drop; không cần thay thư mục uploads/volume", async (t) => {
    const f = await fixture(t);
    await f.create();
    // Git checkout CRLF on Windows and LF on Linux must be compatible.
    await fs.writeFile(path.join(f.target, "prisma/schema.prisma"), "model User {\r\n id String\r\n}\r\n");
    await f.restore();
    assert.equal(f.targetClosed(), true);
    const restoreCalls = f.calls.filter((call) => call.tool === "mongorestore");
    assert.equal(restoreCalls.length, 2);
    assert.ok(restoreCalls[0].args.includes("--dryRun"));
    assert.ok(restoreCalls[1].args.includes("--nsInclude=achan_old.*"));
    assert.ok(restoreCalls[1].args.includes("--nsFrom=achan_old.*"));
    assert.ok(restoreCalls[1].args.includes("--nsTo=achan_new.*"));
    assert.ok(restoreCalls.every((call) => !call.args.includes("--drop")));
    assert.deepEqual(await fs.readFile(path.join(f.target, "uploads/lessons/video.mp4")), await fs.readFile(path.join(f.apiRoot, "uploads/lessons/video.mp4")));
    assert.deepEqual((await fs.readdir(path.join(f.target, "uploads"))).sort(), ["documents", "lessons"]);
    await verifyBackup(f.output);
});

test("backup: cần xác nhận offline, không ghi đè backup cũ hoặc đặt backup trong uploads", async (t) => {
    const f = await fixture(t);
    await assert.rejects(f.create({ offline: false }), /--offline/);
    await assert.rejects(f.create({ output: path.join(f.apiRoot, "uploads/backup") }), /tách biệt/);
    await f.create();
    await assert.rejects(f.create(), /EEXIST/);
    await verifyBackup(f.output);
});

test("backup: từ chối backup qua symlink vào uploads", { skip: process.platform === "win32" ? "Windows symlink cần quyền hệ thống" : false }, async (t) => {
    const f = await fixture(t);
    const alias = path.join(f.root, "alias");
    await fs.symlink(path.join(f.apiRoot, "uploads"), alias);
    await assert.rejects(f.create({ output: path.join(alias, "backup") }), /tách biệt/);
});

test("verify: phát hiện tệp mất, thừa, đổi nội dung cùng kích thước", async (t) => {
    const f = await fixture(t);
    await f.create();
    const video = path.join(f.output, "uploads/lessons/video.mp4");
    const bytes = await fs.readFile(video);
    await fs.writeFile(video, Buffer.alloc(bytes.length));
    await assert.rejects(verifyBackup(f.output), /bị hỏng/);
    await fs.writeFile(video, bytes);
    await fs.writeFile(path.join(f.output, "extra"), "extra");
    await assert.rejects(verifyBackup(f.output), /thiếu tệp|tệp thừa/);
    await fs.unlink(path.join(f.output, "extra"));
    await fs.unlink(video);
    await assert.rejects(verifyBackup(f.output), /thiếu tệp|tệp thừa/);
});

test("verify: từ chối path traversal, đường dẫn Windows và đường dẫn trùng", async (t) => {
    const f = await fixture(t);
    await f.create();
    const manifestFile = path.join(f.output, "manifest.json");
    const original = JSON.parse(await fs.readFile(manifestFile, "utf8"));
    for (const unsafe of ["uploads/../../outside", "uploads\\..\\outside", "uploads/C:/secret", "uploads/video.mp4:secret", "uploads/CON", "uploads/clip?.mp4", "/uploads/file"]) {
        const manifest = structuredClone(original);
        manifest.files[1].path = unsafe;
        await fs.writeFile(manifestFile, JSON.stringify(manifest));
        await assert.rejects(verifyBackup(f.output), /không hợp lệ/);
    }
    const duplicate = structuredClone(original);
    duplicate.files.push({ ...duplicate.files[1], path: duplicate.files[1].path.toUpperCase().replace("UPLOADS/", "uploads/") });
    await fs.writeFile(manifestFile, JSON.stringify(duplicate));
    await assert.rejects(verifyBackup(f.output), /trùng/);
});

test("verify: từ chối phiên bản không hỗ trợ, namespace giả và hard link", async (t) => {
    const f = await fixture(t);
    await f.create();
    const manifestFile = path.join(f.output, "manifest.json");
    const original = JSON.parse(await fs.readFile(manifestFile, "utf8"));
    await fs.writeFile(manifestFile, JSON.stringify({ ...original, version: 999 }));
    await assert.rejects(verifyBackup(f.output), /không được hỗ trợ/);
    await fs.writeFile(manifestFile, JSON.stringify({ ...original, database: "achan_old?other=true" }));
    await assert.rejects(verifyBackup(f.output), /không hợp lệ/);
    await fs.writeFile(manifestFile, JSON.stringify(original));
    await fs.link(path.join(f.output, "database.archive.gz"), path.join(f.root, "linked-archive"));
    await assert.rejects(verifyBackup(f.output), /không dùng liên kết/);
});

test("verify: từ chối symlink trong uploads", { skip: process.platform === "win32" ? "Windows symlink cần quyền hệ thống" : false }, async (t) => {
    const f = await fixture(t);
    await f.create();
    const video = path.join(f.output, "uploads/lessons/video.mp4");
    await fs.unlink(video);
    await fs.symlink(path.join(f.apiRoot, "uploads/lessons/video.mp4"), video);
    await assert.rejects(verifyBackup(f.output), /liên kết/);
});

test("restore: từ chối mọi thay đổi nếu offline, xác nhận, schema, checksum, DB hoặc uploads không đạt", async (t) => {
    const f = await fixture(t);
    await f.create();
    await assert.rejects(f.restore({ offline: false }), /--offline/);
    await assert.rejects(f.restore({ confirmDatabase: "wrong" }), /--confirm-database/);
    await assert.rejects(f.restore({ connect: async () => ({ inventory: async () => inventory, close: async () => {} }) }), /đã có dữ liệu/);
    await fs.writeFile(path.join(f.target, "uploads/existing"), "keep");
    await assert.rejects(f.restore(), /còn tệp/);
    assert.equal(await fs.readFile(path.join(f.target, "uploads/existing"), "utf8"), "keep");
    await fs.unlink(path.join(f.target, "uploads/existing"));
    await fs.appendFile(path.join(f.target, "prisma/schema.prisma"), "changed");
    await assert.rejects(f.restore(), /Schema khác/);
    await fs.copyFile(path.join(f.apiRoot, "prisma/schema.prisma"), path.join(f.target, "prisma/schema.prisma"));
    await fs.appendFile(path.join(f.output, "database.archive.gz"), "changed");
    await assert.rejects(f.restore(), /bị hỏng/);
    assert.equal(f.calls.filter((call) => call.tool === "mongorestore").length, 0);
});

test("backup: lỗi tool không có manifest hoàn tất và vẫn đóng kết nối", async (t) => {
    const f = await fixture(t);
    await assert.rejects(f.create({ runTool: async () => { throw new Error("tool failed"); } }), /tool failed/);
    assert.equal(f.sourceClosed(), true);
    await assert.rejects(fs.access(path.join(f.output, "manifest.json")));
});

test("backup: phát hiện nguồn đổi số bản ghi trong lúc dump", async (t) => {
    const f = await fixture(t);
    let reads = 0;
    await assert.rejects(f.create({ connect: async () => ({ inventory: async () => ++reads === 1 ? inventory : [], close: async () => {} }) }), /Dữ liệu thay đổi/);
    await assert.rejects(fs.access(path.join(f.output, "manifest.json")));
});

test("restore: dừng nếu database vừa được ghi giữa chừng", async (t) => {
    const f = await fixture(t);
    await f.create();
    let reads = 0;
    await assert.rejects(f.restore({ connect: async () => ({ inventory: async () => ++reads === 1 ? [] : inventory, close: async () => {} }) }), /vừa phát sinh dữ liệu/);
    assert.equal(f.calls.filter((call) => call.tool === "mongorestore" && !call.args.includes("--dryRun")).length, 0);
});

test("restore: số bản ghi sai giữ API tắt và học liệu tạm để xử lý, không báo thành công", async (t) => {
    const f = await fixture(t);
    await f.create();
    const logs = [];
    await assert.rejects(f.restore({ log: (line) => logs.push(line), connect: async () => ({ inventory: async () => [], close: async () => {} }) }), /không khớp/);
    assert.ok(logs.some((line) => line.includes("Giữ API tắt")));
    assert.ok(logs.some((line) => line.includes("Học liệu tạm")));
    await assert.rejects(fs.access(path.join(f.target, "uploads/lessons/video.mp4")));
});

test("tool: không lộ URI khi chương trình không tồn tại", async () => {
    await assert.rejects(runMongoTool("achan-nonexistent-mongo-tool", [], sourceUri), (error) => {
        assert.ok(!error.message.includes("secret"));
        assert.match(error.message, /MongoDB Database Tools/);
        return true;
    });
});
