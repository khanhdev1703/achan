import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { MongoClient, ObjectId } from "mongodb";
import { create } from "tar";
import { createBackup } from "../src/backup/backup.js";
import { createAdminImportService } from "../src/backup/adminImport.js";
import { createWriteGate } from "../src/backup/writeGate.js";
import { openImportDatabase } from "../src/backup/importDatabase.js";

const testUri = process.env.ACHAN_BACKUP_TEST_URI;
const oid = (digit) => new ObjectId(digit.repeat(24));
const timestamp = new Date("2026-01-02T03:04:05Z");
const user = (digit, role, email) => ({ _id: oid(digit), name: `User ${digit}`, email, role, password: `hashed-password-${digit}`, credentialVersion: `version-${digit}`,
    studentCode: `${role}-${digit}`, isDelete: false, createdAt: timestamp, updatedAt: timestamp });

async function fixture(t, { conflict = false, checkpoint, connect } = {}) {
    const suffix = randomBytes(6).toString("hex");
    const sourceName = `achan_import_test_src_${suffix}`;
    const targetName = `achan_import_test_dst_${suffix}`;
    const makeUri = (name) => testUri.replace(/(mongodb(?:\+srv)?:\/\/[^/?#]+\/)[^?#]+/, `$1${name}`);
    const sourceUri = makeUri(sourceName);
    const targetUri = makeUri(targetName);
    const sourceClient = new MongoClient(sourceUri);
    const targetClient = new MongoClient(targetUri);
    await sourceClient.connect(); await targetClient.connect();
    const sourceDb = sourceClient.db(sourceName), targetDb = targetClient.db(targetName);
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-import-integration-"));
    t.after(async () => {
        for (const [db, name] of [[sourceDb, sourceName], [targetDb, targetName]]) { assert.match(name, /^achan_import_test_(src|dst)_[a-f0-9]{12}$/); await db.dropDatabase(); }
        await sourceClient.close(); await targetClient.close();
        assert.ok(path.basename(root).startsWith("achan-import-integration-")); await fs.rm(root, { recursive: true, force: true });
    });
    const sourceRoot = path.join(root, "source"), apiRoot = path.join(root, "target");
    for (const directory of [sourceRoot, apiRoot]) {
        await fs.mkdir(path.join(directory, "prisma"), { recursive: true });
        await fs.copyFile(fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url)), path.join(directory, "prisma/schema.prisma"));
        await fs.mkdir(path.join(directory, "uploads/lessons"), { recursive: true });
    }
    await fs.writeFile(path.join(sourceRoot, "uploads/lessons/new.mp4"), "ສະບາຍດີ — new video bytes");
    await fs.writeFile(path.join(apiRoot, "uploads/lessons/old.mp4"), "old video bytes");
    await fs.mkdir(path.join(apiRoot, "uploads/avatars"));
    await fs.writeFile(path.join(apiRoot, "uploads/avatars/admin.png"), "keep-admin-avatar");
    const admin = { ...user("a", "ADMIN", "admin@target.test"), avatar: "/uploads/avatars/admin.png" };
    const archivedAdmin = { ...user("d", "ADMIN", "archived@target.test"), isDelete: true };
    const teacher = user("1", "TEACHER", "teacher@source.test");
    const student = user(conflict === "id" ? "a" : "2", "STUDENT", conflict === "email" ? admin.email : "student@source.test");
    const sourceAdmin = user("3", "ADMIN", "admin@source.test");
    await sourceDb.collection("User").insertMany([teacher, student, sourceAdmin]);
    await sourceDb.collection("User").createIndex({ email: 1 }, { unique: true });
    await sourceDb.collection("Course").insertOne({ _id: oid("4"), teacherId: teacher._id, title: "Khóa mới", createdAt: timestamp });
    await sourceDb.collection("Lesson").insertOne({ _id: oid("5"), courseId: oid("4"), title: "Bài mới", video: "/uploads/lessons/new.mp4", order: 1 });
    await sourceDb.collection("Enrollment").insertOne({ _id: oid("6"), studentId: student._id, courseId: oid("4"), expiresAt: timestamp });
    await sourceDb.collection("Notification").insertMany([{ _id: oid("7"), recipientId: student._id, title: "Student message" }, { _id: oid("8"), recipientId: sourceAdmin._id, title: "Excluded admin message" }]);
    await sourceDb.collection("RefreshToken").insertOne({ _id: oid("9"), userId: student._id, tokenHash: "never-import" });
    await targetDb.collection("User").insertMany([admin, archivedAdmin, user("b", "STUDENT", "old-student@target.test")]);
    await targetDb.collection("User").createIndex({ email: 1 }, { unique: true });
    await targetDb.collection("RefreshToken").insertMany([{ _id: oid("c"), userId: admin._id, tokenHash: "keep-admin-session" }, { _id: oid("e"), userId: oid("b"), tokenHash: "remove-old-session" }]);
    await targetDb.collection("Course").insertOne({ _id: oid("f"), title: "Old course" });
    await targetDb.collection("LegacyData").insertOne({ value: "remove this too" });
    const bundle = path.join(root, "bundle");
    await createBackup({ apiRoot: sourceRoot, output: bundle, uri: sourceUri, offline: true });
    const tar = path.join(root, "input.tar");
    await create({ file: tar, cwd: root, portable: true }, ["bundle"]);
    const bytes = await fs.readFile(tar);
    const gate = createWriteGate();
    const options = { apiRoot, uri: targetUri, gate, environment: {}, ...(checkpoint && { checkpoint }), ...(connect && { connect }) };
    const service = createAdminImportService(options);
    const actor = { id: admin._id.toHexString(), name: admin.name };
    const originalUsers = await targetDb.collection("User").find({}).sort({ _id: 1 }).toArray();
    const job = await service.create({ name: "backup.taz", size: bytes.length, fingerprint: "same-file" }, actor);
    await assert.rejects(service.chunk(job.id, 0, bytes, { id: "other-admin" }), /Admin khác/);
    await service.chunk(job.id, 0, bytes, actor);
    await service.chunk(job.id, 0, bytes, actor); // identical retry is idempotent
    await service.prepare(job.id, actor); await service.settled();
    return { service, gate, actor, job, apiRoot, targetUri, targetDb, sourceDb, admin, archivedAdmin, student, sourceAdmin, originalUsers, options };
}

test("import: MongoDB thật thay toàn bộ dữ liệu, giữ nguyên mọi ADMIN, mật khẩu, phiên Admin và ảnh; không phục hồi phiên cũ", { skip: !testUri, timeout: 120_000 }, async (t) => {
    const f = await fixture(t);
    const ready = (await f.service.status(f.actor)).job;
    assert.equal(ready.state, "ready", ready.error);
    assert.equal(ready.summary.adminsKept, 2);
    assert.deepEqual(await f.targetDb.collection("User").find({}).sort({ _id: 1 }).toArray(), f.originalUsers, "Preview must not replace live records");
    await assert.rejects(f.service.confirm(f.job.id, { confirm: false }, f.actor), /xác nhận/);
    await f.targetDb.collection("User").updateOne({ _id: f.admin._id }, { $set: { password: "changed-after-preview" } });
    await f.service.confirm(f.job.id, { confirm: true, previewToken: ready.previewToken }, f.actor); await f.service.settled();
    const done = (await f.service.status(f.actor)).job;
    assert.equal(done.state, "completed", done.error);
    assert.equal(f.gate.paused, false);
    assert.deepEqual(await f.targetDb.collection("User").findOne({ _id: f.admin._id }), { ...f.admin, password: "changed-after-preview" });
    assert.deepEqual(await f.targetDb.collection("User").findOne({ _id: f.archivedAdmin._id }), f.archivedAdmin);
    assert.equal(await f.targetDb.collection("User").countDocuments(), 4);
    assert.equal(await f.targetDb.collection("User").findOne({ _id: f.sourceAdmin._id }), null);
    const student = await f.targetDb.collection("User").findOne({ _id: f.student._id });
    assert.equal(student.password, f.student.password);
    assert.notEqual(student.credentialVersion, f.student.credentialVersion);
    assert.equal(await f.targetDb.collection("LegacyData").countDocuments(), 0);
    assert.equal(await f.targetDb.collection("RefreshToken").countDocuments(), 1);
    assert.equal((await f.targetDb.collection("RefreshToken").findOne({})).tokenHash, "keep-admin-session");
    assert.equal(await f.targetDb.collection("Notification").countDocuments(), 1);
    assert.equal((await f.targetDb.collection("AdminAuditLog").findOne({ action: "BACKUP_IMPORT" })).actorId.toHexString(), f.actor.id);
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/lessons/new.mp4"), "utf8"), "ສະບາຍດີ — new video bytes");
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/avatars/admin.png"), "utf8"), "keep-admin-avatar");
    await assert.rejects(fs.access(path.join(f.apiRoot, "uploads/lessons/old.mp4")));
    assert.equal((await f.targetDb.listCollections().toArray()).some((entry) => entry.name.startsWith("__achan_")), false);
});

for (const conflict of ["email", "id"]) test(`import: ${conflict} trùng ADMIN bị từ chối trước khi thay đổi dữ liệu`, { skip: !testUri, timeout: 120_000 }, async (t) => {
    const f = await fixture(t, { conflict });
    const job = (await f.service.status(f.actor)).job;
    assert.equal(job.state, "failed"); assert.match(job.error, /trùng với Admin/);
    assert.deepEqual(await f.targetDb.collection("User").find({}).sort({ _id: 1 }).toArray(), f.originalUsers);
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/lessons/old.mp4"), "utf8"), "old video bytes");
});

test("import: khởi động lại sau mốc committed giữ dữ liệu mới và chỉ dọn bản cũ", { skip: !testUri, timeout: 120_000 }, async (t) => {
    let failCleanup = false;
    const f = await fixture(t, { checkpoint: async (phase) => { if (phase === "committed") { failCleanup = true; throw new Error("crash after commit"); } },
        connect: async (...args) => {
            const engine = await openImportDatabase(...args);
            if (failCleanup) engine.cleanupBefore = async () => { throw new Error("cleanup connection lost"); };
            return engine;
        } });
    const ready = (await f.service.status(f.actor)).job;
    await f.service.confirm(f.job.id, { confirm: true, previewToken: ready.previewToken }, f.actor); await f.service.settled();
    assert.equal(f.gate.paused, true);
    const gate = createWriteGate();
    const recovered = createAdminImportService({ ...f.options, gate, connect: openImportDatabase });
    await recovered.initialize();
    assert.equal((await recovered.status(f.actor)).job.state, "completed");
    assert.equal(gate.paused, false);
    assert.equal(await f.targetDb.collection("Course").countDocuments({ title: "Khóa mới" }), 1);
    assert.deepEqual(await f.targetDb.collection("User").findOne({ _id: f.admin._id }), f.admin);
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/lessons/new.mp4"), "utf8"), "ສະບາຍດີ — new video bytes");
    await assert.rejects(fs.access(path.join(f.apiRoot, "uploads/lessons/old.mp4")));
});

for (const at of ["database", "media"]) test(`import: lỗi sau bước ${at} hoàn tác cả database và học liệu`, { skip: !testUri, timeout: 120_000 }, async (t) => {
    const f = await fixture(t, { checkpoint: async (phase) => { if (phase === at) throw new Error("Injected failure"); } });
    const ready = (await f.service.status(f.actor)).job;
    assert.equal(ready.state, "ready", ready.error);
    await f.service.confirm(f.job.id, { confirm: true, previewToken: ready.previewToken }, f.actor); await f.service.settled();
    assert.equal((await f.service.status(f.actor)).job.state, "failed");
    assert.deepEqual(await f.targetDb.collection("User").find({}).sort({ _id: 1 }).toArray(), f.originalUsers);
    assert.equal(await f.targetDb.collection("LegacyData").countDocuments(), 1);
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/lessons/old.mp4"), "utf8"), "old video bytes");
    assert.equal(f.gate.paused, false);
    await assert.rejects(fs.access(path.join(f.apiRoot, "uploads/lessons/new.mp4")));
});

test("import: lỗi kết nối khi hoàn tác giữ bảo trì, lần khởi động kế tiếp tự phục hồi trước khi mở API", { skip: !testUri, timeout: 120_000 }, async (t) => {
    let failRecovery = false;
    const f = await fixture(t, { checkpoint: async (phase) => { if (phase === "database") { failRecovery = true; throw new Error("crash"); } },
        connect: async (...args) => {
            const engine = await openImportDatabase(...args);
            if (failRecovery) engine.rollback = async () => { throw new Error("connection lost"); };
            return engine;
        } });
    const ready = (await f.service.status(f.actor)).job;
    await f.service.confirm(f.job.id, { confirm: true, previewToken: ready.previewToken }, f.actor); await f.service.settled();
    assert.equal(f.gate.paused, true);
    const recoveredGate = createWriteGate();
    const recovered = createAdminImportService({ ...f.options, gate: recoveredGate, connect: openImportDatabase });
    assert.equal(recoveredGate.paused, true);
    await recovered.initialize();
    assert.equal(recoveredGate.paused, false);
    assert.deepEqual(await f.targetDb.collection("User").find({}).sort({ _id: 1 }).toArray(), f.originalUsers);
    assert.equal(await fs.readFile(path.join(f.apiRoot, "uploads/lessons/old.mp4"), "utf8"), "old video bytes");
});
