import test from "node:test";
import assert from "node:assert/strict";
import { addClient, emitNotification, disconnectNotificationClients } from "../src/modules/notifications/notification.events.js";
import { createWriteGate } from "../src/backup/writeGate.js";

test("import: đóng SSE cũ và callback cũ không gỡ nhầm kết nối mới của cùng user", () => {
    let closed = 0, written = 0;
    const remove = addClient("same-user", { end: () => closed++, write: () => { throw new Error("old connection must not receive new data"); } });
    disconnectNotificationClients();
    assert.equal(closed, 1);
    addClient("same-user", { end: () => {}, write: () => written++ });
    remove();
    emitNotification("same-user", { title: "new notification" });
    assert.ok(written > 0);
    disconnectNotificationClients();
});

test("import: giai đoạn chuyển dữ liệu chặn cả API đọc, trạng thái và học liệu; hồi phục mở lại", async () => {
    const gate = createWriteGate();
    const resume = await gate.pause({ blockReads: true, blockControl: true });
    for (const path of ["/api/admin/backups/imports", "/api/users/me", "/uploads/lessons/video.mp4"]) {
        let status;
        gate.middleware({ method: "GET", path }, { set: () => {}, status: (code) => { status = code; return { json: () => {} }; } }, () => { throw new Error("must remain paused"); });
        assert.equal(status, 503);
    }
    resume();
    let allowed = false;
    gate.middleware({ method: "GET", path: "/api/users/me" }, {}, () => { allowed = true; });
    assert.equal(allowed, true);
});
