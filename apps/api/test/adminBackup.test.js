import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import express from "express";
import { createWriteGate, supportsWebBackup } from "../src/backup/writeGate.js";
import { createAdminBackupService } from "../src/backup/adminBackup.js";
import { createBackupRouters } from "../src/backup/adminBackup.routes.js";

const exec = promisify(execFile);
const actor = { id: "a".repeat(24), name: "Quản trị", role: "ADMIN", credentialVersion: "v1" };
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
async function server(t, app) {
    const instance = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => instance.once("listening", resolve));
    t.after(() => { instance.closeAllConnections(); return new Promise((resolve) => instance.close(resolve)); });
    return `http://127.0.0.1:${instance.address().port}`;
}

test("backup gate: chặn thao tác ghi mới, chờ thao tác cũ, cho phép xem trạng thái và tự mở lại", async (t) => {
    const gate = createWriteGate({ timeoutMs: 1000 });
    const arrived = deferred();
    const finish = deferred();
    const app = express();
    app.use(gate.middleware);
    app.get("/api/read", (req, res) => res.json({ ok: true }));
    app.post("/api/write", async (req, res) => { arrived.resolve(); await finish.promise; res.json({ ok: true }); });
    app.post("/api/admin/backups", (req, res) => res.json({ ok: true }));
    const url = await server(t, app);
    const pending = fetch(`${url}/api/write`, { method: "POST" });
    await arrived.promise;
    const paused = gate.pause();
    assert.equal(gate.paused, true);
    const blocked = await fetch(`${url}/api/write`, { method: "POST" });
    assert.equal(blocked.status, 503);
    assert.equal(blocked.headers.get("retry-after"), "15");
    assert.equal((await blocked.json()).code, "BACKUP_IN_PROGRESS");
    assert.equal((await fetch(`${url}/api/read`)).status, 200);
    assert.equal((await fetch(`${url}/api/admin/backups`, { method: "POST" })).status, 200);
    finish.resolve();
    assert.equal((await pending).status, 200);
    const resume = await paused;
    await assert.rejects(gate.pause(), /Đang có bản/);
    resume();
    assert.equal((await fetch(`${url}/api/write`, { method: "POST" })).status, 200);
});

test("backup gate: kết nối bị ngắt không được coi là controller đã ngừng ghi", async () => {
    const gate = createWriteGate({ timeoutMs: 25 });
    gate.middleware({ method: "POST", path: "/api/write" }, { once: () => {} }, () => {});
    await assert.rejects(gate.pause(), /chưa hoàn tất/);
    assert.equal(gate.paused, false);
    assert.equal(supportsWebBackup({ exec_mode: "cluster_mode" }), false);
    assert.equal(supportsWebBackup({ instances: "2" }), false);
    assert.equal(supportsWebBackup({ NODE_APP_INSTANCE: "1" }), false);
    assert.equal(supportsWebBackup({ exec_mode: "fork_mode", NODE_APP_INSTANCE: "0" }), true);
});

async function serviceFixture(t, options = {}) {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-admin-backup-test-"));
    t.after(async () => {
        assert.ok(path.basename(root).startsWith("achan-admin-backup-test-"));
        await fs.rm(root, { recursive: true, force: true });
    });
    let paused = false;
    const audits = [];
    const config = { apiRoot: root, uri: "mongodb://secret:password@localhost/achan", environment: {},
        gate: { get paused() { return paused; }, pause: async () => { paused = true; return () => { paused = false; }; } },
        audit: async (...args) => audits.push(args),
        snapshot: async ({ output }) => {
            assert.equal(paused, true);
            await fs.mkdir(output);
            await fs.writeFile(path.join(output, "test.mp4"), "test-video");
            return { files: [{ path: "test.mp4" }], collections: [{ name: "User", count: 12 }] };
        },
        run: async (command, args) => {
            if (args.includes("--version")) return;
            assert.equal(paused, false, "Packing must not keep application writes paused");
            await exec(command, args, { windowsHide: true });
        }, ...options };
    const service = createAdminBackupService(config);
    return { root, config, service, audits, paused: () => paused };
}

test("admin backup: tạo nền, tar thật, giữ danh sách sau restart và không lộ URI/đường dẫn", async (t) => {
    const f = await serviceFixture(t);
    assert.equal((await f.service.list()).canCreate, true);
    const job = await f.service.start(actor);
    await f.service.settled();
    const list = await f.service.list();
    assert.equal(list.backups[0].status, "ready");
    assert.equal(list.backups[0].recordCount, 12);
    assert.equal(list.backups[0].fileCount, 1);
    assert.match(list.backups[0].sha256, /^[a-f0-9]{64}$/);
    assert.equal(f.paused(), false);
    assert.equal(f.audits[0][2], "BACKUP_CREATE");
    const { file } = await f.service.archive(job.id);
    const contents = await exec("tar", ["-tf", file], { windowsHide: true });
    assert.match(contents.stdout, /bundle\/test.mp4/);
    assert.ok(!JSON.stringify(list).includes("password"));
    assert.ok(!JSON.stringify(list).includes(f.root));
    assert.equal((await createAdminBackupService(f.config).list()).backups[0].status, "ready");
    const done = f.service.beginDownload(job.id);
    await assert.rejects(f.service.remove(job.id, actor), /Đang tạo hoặc tải/);
    done(); done();
    await f.service.remove(job.id, actor);
    assert.equal((await f.service.list()).backups.length, 0);
    assert.equal(f.audits.at(-1)[2], "BACKUP_DELETE");
    await assert.rejects(f.service.archive("../outside"), /không hợp lệ/);
});

test("admin backup: giới hạn số bản và chặn hai tác vụ đồng thời", async (t) => {
    const entered = deferred();
    const finish = deferred();
    const f = await serviceFixture(t, { maxBackups: 1, snapshot: async ({ output }) => {
        entered.resolve(); await finish.promise;
        await fs.mkdir(output); await fs.writeFile(path.join(output, "file"), "data");
        return { files: [], collections: [] };
    } });
    await f.service.start(actor);
    await entered.promise;
    await assert.rejects(f.service.start(actor), /Đang tạo bản/);
    const independent = createAdminBackupService(f.config);
    await assert.rejects(independent.start(actor), /tác vụ sao lưu/);
    finish.resolve();
    await f.service.settled();
    assert.equal((await f.service.list()).canCreate, false);
    await assert.rejects(f.service.start(actor), /Đã lưu 1/);
});

test("admin backup: lỗi snapshot/đĩa không để hệ thống bị khóa, không cho tải bản dở", async (t) => {
    const f = await serviceFixture(t, { snapshot: async () => { throw new Error("mongodb://secret:password@host/db"); } });
    const job = await f.service.start(actor);
    await f.service.settled();
    assert.equal(f.paused(), false);
    const list = await f.service.list();
    assert.equal(list.backups[0].status, "failed");
    assert.ok(!JSON.stringify(list).includes("password"));
    await assert.rejects(f.service.archive(job.id), /chưa sẵn sàng/);
    assert.equal(list.canCreate, true);
});

test("admin backup: thiếu công cụ hoặc PM2 cluster thì không chạy snapshot", async (t) => {
    const f = await serviceFixture(t, { run: async () => { throw new Error("not found"); } });
    assert.match((await f.service.list()).unavailableReason, /Database Tools/);
    await assert.rejects(f.service.start(actor), /Database Tools/);
    assert.equal(f.paused(), false);
    const cluster = createAdminBackupService({ ...f.config, environment: { exec_mode: "cluster_mode" } });
    assert.match((await cluster.list()).unavailableReason, /một tiến trình/);
});

test("admin backup: không khóa ghi hay ghi nhật ký khi kiểm tra dung lượng thất bại", async (t) => {
    const f = await serviceFixture(t, { preflight: async () => { throw new Error("Not enough disk space"); } });
    await assert.rejects(f.service.start(actor), /Not enough disk space/);
    assert.equal(f.paused(), false);
    assert.equal(f.audits.length, 0);
    assert.equal((await f.service.list()).backups.length, 0);
});

test("admin backup routes: chỉ ADMIN được tạo/xóa/cấp lượt tải; cookie chỉ tải đúng file và quyền hiện tại", async (t) => {
    const f = await serviceFixture(t);
    const job = await f.service.start(actor);
    await f.service.settled();
    let currentActor = { ...actor };
    const routers = createBackupRouters({ service: f.service,
        auth: (req, res, next) => { if (!req.headers.authorization) return res.sendStatus(401); req.user = { id: actor.id, role: req.headers.authorization }; next(); },
        authorize: (role) => (req, res, next) => req.user.role === role ? next() : res.sendStatus(403),
        getActor: async () => { if (currentActor.role !== "ADMIN") { const error = new Error("Forbidden"); error.statusCode = 403; throw error; } return currentActor; },
    });
    const app = express();
    app.use("/api/admin/backups", routers.download, routers.admin);
    app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
    const url = `${await server(t, app)}/api/admin/backups`;
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { Authorization: "STUDENT" } })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: { Authorization: "TEACHER" } })).status, 403);
    assert.equal((await fetch(`${url}/${job.id}`, { method: "DELETE", headers: { Authorization: "STUDENT" } })).status, 403);
    assert.equal((await fetch(`${url}/${job.id}/download`)).status, 401);
    const ticket = await fetch(`${url}/${job.id}/download-ticket`, { method: "POST", headers: { Authorization: "ADMIN" } });
    assert.equal(ticket.status, 200);
    const cookie = ticket.headers.get("set-cookie");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, new RegExp(`Path=/api/admin/backups/${job.id}/download`));
    const headers = { Cookie: cookie.split(";")[0], Range: "bytes=0-9" };
    const partial = await fetch(`${url}/${job.id}/download`, { headers });
    assert.equal(partial.status, 206);
    assert.equal((await partial.arrayBuffer()).byteLength, 10);
    assert.match(partial.headers.get("content-disposition"), /attachment/);
    assert.match(partial.headers.get("cache-control"), /no-store/);
    assert.equal((await fetch(`${url}/${"b".repeat(24)}/download`, { headers })).status, 401);
    currentActor = { ...actor, credentialVersion: "changed" };
    assert.equal((await fetch(`${url}/${job.id}/download`, { headers })).status, 401);
    currentActor = { ...actor, role: "STUDENT" };
    assert.equal((await fetch(`${url}/${job.id}/download`, { headers })).status, 403);
});
