import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import { databaseName } from "../src/backup/backup.js";

const testUri = process.env.ACHAN_BACKUP_TEST_URI;
test("admin backup HTTP integration: auth thật → snapshot MongoDB → file tải streaming → nhật ký/xóa", {
    skip: !testUri && "Cần ACHAN_BACKUP_TEST_URI và Database Tools",
    timeout: 120_000,
}, async (t) => {
    databaseName(testUri);
    const name = `achan_backup_test_http_${randomBytes(8).toString("hex")}`;
    const uri = testUri.replace(/(mongodb(?:\+srv)?:\/\/[^/?#]+\/)[^?#]+/, `$1${name}`);
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-http-backup-test-"));
    const previousCwd = process.cwd();
    const oldUri = process.env.DATABASE_URL;
    const oldSecret = process.env.JWT_SECRET;
    let prisma;
    let server;
    t.after(async () => {
        if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
        if (prisma) {
            assert.equal(databaseName(uri), name);
            assert.match(name, /^achan_backup_test_http_[a-f0-9]{16}$/);
            try { await prisma.$runCommandRaw({ dropDatabase: 1 }); } finally { await prisma.$disconnect(); }
        }
        process.chdir(previousCwd);
        if (oldUri === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUri;
        if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret;
        assert.ok(path.basename(root).startsWith("achan-http-backup-test-"));
        await fs.rm(root, { recursive: true, force: true });
    });
    await fs.mkdir(path.join(root, "prisma"));
    await fs.copyFile(fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url)), path.join(root, "prisma/schema.prisma"));
    await fs.mkdir(path.join(root, "uploads/lessons"), { recursive: true });
    await fs.writeFile(path.join(root, "uploads/lessons/test.mp4"), randomBytes(128 * 1024));
    process.chdir(root);
    process.env.DATABASE_URL = uri;
    process.env.JWT_SECRET = "isolated-backup-test-secret";
    const { default: app } = await import("../src/app.js");
    ({ prisma } = await import("../src/config/database.js"));
    const { adminBackupService } = await import("../src/backup/adminBackup.instance.js");
    const adminId = "111111111111111111111111";
    const studentId = "222222222222222222222222";
    await prisma.$runCommandRaw({ insert: "User", documents: [
        { _id: { $oid: adminId }, name: "Admin test", email: "admin@example.test", password: "admin-password-hash", studentCode: "ADMIN_TEST", role: "ADMIN", isDelete: false },
        { _id: { $oid: studentId }, name: "Student test", email: "student@example.test", password: "student-password-hash", studentCode: "HS_TEST", role: "STUDENT", isDelete: false },
    ] });
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/admin/backups`;
    const headers = { Authorization: `Bearer ${jwt.sign({ id: adminId, role: "ADMIN" }, process.env.JWT_SECRET)}` };
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { Authorization: `Bearer ${jwt.sign({ id: studentId, role: "STUDENT" }, process.env.JWT_SECRET)}` } })).status, 403);
    const response = await fetch(url, { method: "POST", headers });
    assert.equal(response.status, 202, await response.clone().text());
    const { data: job } = await response.json();
    await adminBackupService.settled();
    const list = (await (await fetch(url, { headers })).json()).data;
    assert.equal(list.backups[0].status, "ready", list.backups[0].error);
    const ticket = await fetch(`${url}/${job.id}/download-ticket`, { method: "POST", headers });
    assert.equal(ticket.status, 200);
    const cookie = ticket.headers.get("set-cookie").split(";")[0];
    const download = await fetch(`${url}/${job.id}/download`, { headers: { Cookie: cookie } });
    assert.equal(download.status, 200);
    assert.match(download.headers.get("content-disposition"), /attachment/);
    const backupBytes = Buffer.from(await download.arrayBuffer());
    assert.equal(backupBytes.byteLength, list.backups[0].bytes);
    const imports = `${url}/imports`;
    const { adminImportService } = await import("../src/backup/adminImport.instance.js");
    assert.equal((await fetch(imports, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).status, 401);
    const created = await fetch(imports, { method: "POST", headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ name: "backup.tar", size: backupBytes.length, fingerprint: "http-test-file" }) });
    assert.equal(created.status, 201, await created.clone().text());
    const importId = (await created.json()).data.id;
    assert.equal((await fetch(`${imports}/${importId}/chunks/0`, { method: "PUT", headers: { ...headers, "Content-Type": "application/octet-stream" }, body: backupBytes })).status, 200);
    assert.deepEqual((await (await fetch(imports, { headers })).json()).data.job.received, [0]);
    assert.equal((await fetch(`${imports}/${importId}/prepare`, { method: "POST", headers })).status, 202);
    await adminImportService.settled();
    const preview = (await (await fetch(imports, { headers })).json()).data.job;
    assert.equal(preview.state, "ready", preview.error);
    assert.equal(preview.summary.adminsKept, 1);
    assert.equal((await fetch(`${imports}/${importId}/confirm`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ confirm: false }) })).status, 400);
    assert.equal((await fetch(`${imports}/${importId}/confirm`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true, previewToken: preview.previewToken }) })).status, 202);
    await adminImportService.settled();
    const result = (await (await fetch(imports, { headers })).json()).data.job;
    assert.equal(result.state, "completed", result.error);
    const removed = await fetch(`${url}/${job.id}`, { method: "DELETE", headers });
    assert.equal(removed.status, 200);
    const audit = (await prisma.$runCommandRaw({ find: "AdminAuditLog", filter: {} })).cursor.firstBatch;
    assert.deepEqual(audit.map((entry) => entry.action), ["BACKUP_CREATE", "BACKUP_IMPORT", "BACKUP_DELETE"]);
    assert.equal((await fetch(`${url}/${job.id}/download`, { headers: { Cookie: cookie } })).status, 401);
});
