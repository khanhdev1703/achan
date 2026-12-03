import test from "node:test";
import assert from "node:assert/strict";
import { createAdminWorkspace } from "../src/modules/admin/admin.workspace.js";

const adminId = "a".repeat(24);
const userId = "b".repeat(24);
const sessionId = "c".repeat(24);

const admin = {
    id: adminId,
    name: "Quản trị viên",
    email: "admin@example.test",
    role: "ADMIN",
    isDelete: false,
};

const makeDb = ({ sessions = [], session = null, deleteCount } = {}) => {
    const audits = [];
    const db = {
        audits,
        session,
        capturedListArgs: null,
        $transaction: async (work) => work(db),
        user: {
            findUnique: async () => admin,
            update: async () => admin,
        },
        adminAuditLog: {
            create: async ({ data }) => {
                audits.push(data);
                return data;
            },
        },
        refreshToken: {
            findMany: async (args) => {
                db.capturedListArgs = args;
                const { skip = 0, take = sessions.length } = args;
                return sessions.slice(skip, skip + take);
            },
            count: async () => sessions.length,
            findUnique: async ({ where }) =>
                where.id === sessionId ? db.session : null,
            deleteMany: async ({ where }) => {
                if (deleteCount !== undefined) {
                    return { count: deleteCount };
                }
                if (!db.session || where.id !== sessionId) {
                    return { count: 0 };
                }
                db.session = null;
                return { count: 1 };
            },
        },
    };
    return db;
};

const sessionRow = (overrides = {}) => ({
    id: sessionId,
    userId,
    tokenHash: "1234567890abcdef1234567890abcdef",
    createdAt: new Date(Date.now() - 60 * 1000),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    user: {
        id: userId,
        name: "Học sinh",
        email: "hocsinh@example.test",
        role: "STUDENT",
        isDelete: false,
    },
    ...overrides,
});

test("sessions: mặc định chỉ lấy phiên đang hoạt động và che token", async () => {
    const db = makeDb({ sessions: [sessionRow()] });
    const workspace = createAdminWorkspace(db);

    const result = await workspace.sessions({});

    assert.equal(result.total, 1);
    assert.equal(result.items[0].code, "12345678");
    assert.equal(result.items[0].tokenHash, undefined);
    assert.equal(db.capturedListArgs.where.revokedAt.isSet, false);
    assert.ok(db.capturedListArgs.where.expiresAt.gt instanceof Date);
});

test("sessions: lọc theo trạng thái và từ khóa người dùng", async () => {
    const db = makeDb({ sessions: [] });
    const workspace = createAdminWorkspace(db);

    await workspace.sessions({ state: "expired" });
    assert.equal(db.capturedListArgs.where.revokedAt.isSet, false);
    assert.ok(db.capturedListArgs.where.expiresAt.lte instanceof Date);

    await workspace.sessions({ q: "học" });
    const search = db.capturedListArgs.where.user.is;
    assert.deepEqual(
        search.OR.map((entry) => Object.keys(entry)[0]),
        ["name", "email", "studentCode"],
    );
    assert.equal(search.OR[0].name.contains, "học");
});

test("sessions: trạng thái lạ rơi về danh sách đang hoạt động", async () => {
    const db = makeDb({ sessions: [] });
    const workspace = createAdminWorkspace(db);

    await workspace.sessions({ state: "revoked" });

    assert.equal(db.capturedListArgs.where.revokedAt.isSet, false);
    assert.ok(db.capturedListArgs.where.expiresAt.gt instanceof Date);
});

test("revokeSession: xoá phiên và ghi nhật ký quản trị", async () => {
    const db = makeDb({
        session: {
            id: sessionId,
            userId,
            user: { id: userId, name: "Học sinh" },
        },
    });
    const workspace = createAdminWorkspace(db);

    const result = await workspace.revokeSession(sessionId, adminId);

    assert.deepEqual(result, { id: sessionId });
    assert.equal(db.session, null);
    assert.equal(db.audits.length, 1);
    assert.equal(db.audits[0].action, "SESSION_REVOKE");
    assert.equal(db.audits[0].entityId, userId);
    assert.equal(db.audits[0].entityName, "Học sinh");
    assert.equal(db.audits[0].actorId, adminId);
    assert.match(db.audits[0].reason, /xoá/);
});

test("revokeSession: phiên vừa bị xoá ở nơi khác thì báo lỗi", async () => {
    const db = makeDb({
        session: {
            id: sessionId,
            userId,
            user: { id: userId, name: "Học sinh" },
        },
        deleteCount: 0,
    });
    const workspace = createAdminWorkspace(db);

    await assert.rejects(
        workspace.revokeSession(sessionId, adminId),
        (error) => {
            assert.equal(error.statusCode, 400);
            assert.match(error.message, /đã kết thúc/);
            return true;
        },
    );
    assert.equal(db.audits.length, 0);
});

test("revokeSession: phiên không tồn tại thì trả 404", async () => {
    const db = makeDb();
    const workspace = createAdminWorkspace(db);

    await assert.rejects(
        workspace.revokeSession(sessionId, adminId),
        (error) => {
            assert.equal(error.statusCode, 404);
            return true;
        },
    );
});

test("sessions: ID phiên không hợp lệ thì báo lỗi", async () => {
    const db = makeDb();
    const workspace = createAdminWorkspace(db);

    await assert.rejects(
        workspace.revokeSession("khong-phai-id", adminId),
        (error) => {
            assert.equal(error.statusCode, 400);
            return true;
        },
    );
});
