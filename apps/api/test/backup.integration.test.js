import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { createBackup, restoreBackup, verifyBackup, databaseName, digestFile } from "../src/backup/backup.js";
import { createAdminBackupService } from "../src/backup/adminBackup.js";
import { createWriteGate } from "../src/backup/writeGate.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Opt in with an isolated test MongoDB. Never read the application's DATABASE_URL.
const testUri = process.env.ACHAN_BACKUP_TEST_URI;
test("backup integration: MongoDB thật giữ ObjectId, dates, mật khẩu, index, dữ liệu học và tệp lớn khi đổi database", {
    skip: !testUri && "Cần ACHAN_BACKUP_TEST_URI và MongoDB Database Tools",
    timeout: 120_000,
}, async (t) => {
    databaseName(testUri);
    const suffix = randomBytes(8).toString("hex");
    const sourceName = `achan_backup_test_src_${suffix}`;
    const targetName = `achan_backup_test_dst_${suffix}`;
    const replaceDatabase = (name) => testUri.replace(/(mongodb(?:\+srv)?:\/\/[^/?#]+\/)[^?#]+/, `$1${name}`);
    const sourceUri = replaceDatabase(sourceName);
    const targetUri = replaceDatabase(targetName);
    const sourceDb = new PrismaClient({ datasources: { db: { url: sourceUri } } });
    const targetDb = new PrismaClient({ datasources: { db: { url: targetUri } } });
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-backup-integration-"));
    t.after(async () => {
        // Only these two freshly generated test databases and their own temp dir.
        for (const [db, uri, expected] of [[sourceDb, sourceUri, sourceName], [targetDb, targetUri, targetName]]) {
            assert.equal(databaseName(uri), expected);
            assert.match(expected, /^achan_backup_test_(src|dst)_[a-f0-9]{16}$/);
            try { await db.$runCommandRaw({ dropDatabase: 1 }); } finally { await db.$disconnect(); }
        }
        assert.ok(path.basename(root).startsWith("achan-backup-integration-"));
        await fs.rm(root, { recursive: true, force: true });
    });
    const source = path.join(root, "source");
    const target = path.join(root, "target");
    const output = path.join(root, "backup");
    const schemaFile = fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url));
    for (const apiRoot of [source, target]) {
        await fs.mkdir(path.join(apiRoot, "prisma"), { recursive: true });
        await fs.mkdir(path.join(apiRoot, "uploads/lessons"), { recursive: true });
        await fs.copyFile(schemaFile, path.join(apiRoot, "prisma/schema.prisma"));
    }
    const video = path.join(source, "uploads/lessons/test.mp4");
    // 32 MiB is enough to exercise streaming without slowing ordinary tests.
    const handle = await fs.open(video, "wx");
    try {
        for (let i = 0; i < 32; i++) await handle.write(randomBytes(1024 * 1024));
    } finally { await handle.close(); }
    await fs.mkdir(path.join(source, "uploads/documents"));
    await fs.writeFile(path.join(source, "uploads/documents/Bài học.pdf"), "ສະບາຍດີ — Tiếng Lào");
    const userId = { $oid: "1234567890abcdef12345678" };
    const courseId = { $oid: "2234567890abcdef12345678" };
    const createdAt = { $date: "2026-01-02T03:04:05.000Z" };
    const password = await bcrypt.hash("backup-test", 4);
    const user = { _id: userId, name: "Giáo viên ລາວ", email: "backup@example.test", password, role: "TEACHER", isDelete: false, createdAt, updatedAt: createdAt };
    await sourceDb.$runCommandRaw({ insert: "User", documents: [user] });
    await sourceDb.$runCommandRaw({ createIndexes: "User", indexes: [{ key: { email: 1 }, name: "email_unique", unique: true }] });
    await sourceDb.$runCommandRaw({ insert: "Course", documents: [{ _id: courseId, teacherId: userId, title: "Khóa học", createdAt }] });
    await sourceDb.$runCommandRaw({ insert: "QuizAttempt", documents: [{ _id: { $oid: "3234567890abcdef12345678" }, studentId: userId, courseId, score: 87.5, submittedAt: createdAt, answers: [{ optionId: userId, correct: true }] }] });
    await sourceDb.$runCommandRaw({ create: "Notification" }); // Preserve empty collections too.
    const manifest = await createBackup({ apiRoot: source, output, uri: sourceUri, offline: true });
    assert.equal(manifest.collections.length, 4);
    await verifyBackup(output);
    // Exercise the web job with real mongodump + tar, then restore the downloaded
    // archive using the same CLI-compatible bundle format.
    const web = createAdminBackupService({ apiRoot: source, uri: sourceUri, gate: createWriteGate(), environment: {} });
    const job = await web.start({ id: "a".repeat(24), name: "Test admin" });
    await web.settled();
    const status = await web.list();
    assert.equal(status.backups[0].status, "ready", status.backups[0].error);
    const archive = await web.archive(job.id);
    assert.deepEqual(await digestFile(archive.file), { bytes: archive.job.bytes, sha256: archive.job.sha256 });
    const extracted = path.join(root, "extracted");
    await fs.mkdir(extracted);
    await promisify(execFile)("tar", ["-xf", archive.file, "-C", extracted], { windowsHide: true });
    const packedManifest = await verifyBackup(path.join(extracted, "bundle"));
    assert.equal(packedManifest.schemaSha256, manifest.schemaSha256);
    assert.deepEqual(packedManifest.collections, manifest.collections);
    assert.deepEqual(packedManifest.files.filter((file) => file.path.startsWith("uploads/")), manifest.files.filter((file) => file.path.startsWith("uploads/")));
    await restoreBackup({ apiRoot: target, source: path.join(extracted, "bundle"), uri: targetUri, offline: true, confirmDatabase: targetName });
    for (const name of ["User", "Course", "QuizAttempt", "Notification"]) {
        const read = async (db) => (await db.$runCommandRaw({ find: name, filter: {} })).cursor.firstBatch;
        assert.deepEqual(await read(targetDb), await read(sourceDb));
    }
    const restoredUser = (await targetDb.$runCommandRaw({ find: "User", filter: {} })).cursor.firstBatch[0];
    assert.equal(await bcrypt.compare("backup-test", restoredUser.password), true);
    const indexes = await targetDb.$runCommandRaw({ listIndexes: "User" });
    assert.ok(indexes.cursor.firstBatch.some((index) => index.name === "email_unique" && index.unique === true));
    assert.deepEqual(await digestFile(path.join(target, "uploads/lessons/test.mp4")), await digestFile(video));
    await assert.rejects(restoreBackup({ apiRoot: target, source: output, uri: targetUri, offline: true, confirmDatabase: targetName }), /còn tệp/);
    await verifyBackup(output);
});
