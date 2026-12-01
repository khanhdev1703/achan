import test from "node:test";
import assert from "node:assert/strict";
import { createPasswordService } from "../src/modules/users/password.service.js";
import { createAdminWorkspace } from "../src/modules/admin/admin.workspace.js";
import {
    comparePassword,
    hashPassword,
    hasCurrentCredentials,
} from "../src/utils/password.js";

const actorId = "a".repeat(24),
    targetId = "b".repeat(24);
const actorHash = await hashPassword("admin-old-123");
const targetHash = await hashPassword("target-old-123");
const setup = ({
    role = "TEACHER",
    archived = false,
    auditFails = false,
    actorRole = "ADMIN",
    actorArchived = false,
} = {}) => {
    let state = {
        users: [
            {
                id: actorId,
                name: "Admin",
                role: actorRole,
                password: actorHash,
                isDelete: actorArchived,
                credentialVersion: null,
            },
            {
                id: targetId,
                name: "Target",
                role,
                password: targetHash,
                isDelete: archived,
                credentialVersion: null,
            },
        ],
        logs: [],
    };
    const db = {
        async $transaction(work) {
            const draft = structuredClone(state);
            const result = await work({
                user: {
                    findUnique: async ({ where }) => {
                        const row = draft.users.find(
                            (user) => user.id === where.id,
                        );
                        return row ? { ...row } : null;
                    },
                    update: async ({ where, data }) =>
                        Object.assign(
                            draft.users.find((user) => user.id === where.id),
                            data,
                        ),
                },
                adminAuditLog: {
                    create: async ({ data }) => {
                        if (auditFails) throw new Error("Audit failed");
                        draft.logs.push(data);
                    },
                },
            });
            state = draft;
            return result;
        },
    };
    return {
        own: createPasswordService(db),
        admin: createAdminWorkspace(db),
        state: () => state,
    };
};
const resetBody = { newPassword: "1", confirmPassword: "1" };
const changeBody = {
    currentPassword: "target-old-123",
    newPassword: "1",
    confirmPassword: "1",
};

for (const role of ["TEACHER", "ADMIN"]) {
    test(`${role}: self change accepts a simple password, revokes sessions and audits without credentials`, async () => {
        const fixture = setup({ role });
        assert.equal(
            await fixture.own.changePassword(targetId, changeBody),
            undefined,
        );
        const user = fixture.state().users[1];
        assert.ok(await comparePassword("1", user.password));
        assert.equal(
            await comparePassword("target-old-123", user.password),
            false,
        );
        assert.ok(user.credentialVersion);
        const log = fixture.state().logs[0];
        assert.equal(log.action, "PASSWORD_CHANGE");
        assert.equal(log.actorId, targetId);
        assert.equal(log.password, undefined);
        assert.equal(log.before, undefined);
        assert.equal(log.after, undefined);
        assert.ok(!JSON.stringify(log).includes(user.password));
        assert.equal(hasCurrentCredentials({}, user), false);
        assert.equal(
            hasCurrentCredentials(
                { credentialVersion: user.credentialVersion },
                user,
            ),
            true,
        );
    });
}

for (const role of ["TEACHER", "STUDENT", "ADMIN"]) {
    test(`ADMIN can reset ${role} using only password + confirmation`, async () => {
        const fixture = setup({ role });
        const response = await fixture.admin.resetPassword(
            targetId,
            resetBody,
            actorId,
        );
        assert.deepEqual(response, { id: targetId });
        const user = fixture.state().users[1];
        assert.ok(await comparePassword("1", user.password));
        assert.ok(user.credentialVersion);
        const log = fixture.state().logs[0];
        assert.equal(log.action, "PASSWORD_RESET");
        assert.equal(log.reason, "Quản trị viên cấp lại mật khẩu");
        for (const key of [
            "password",
            "newPassword",
            "currentPassword",
            "credentialVersion",
            "before",
            "after",
        ])
            assert.equal(log[key], undefined);
        assert.ok(!JSON.stringify(log).includes(user.password));
        assert.ok(!JSON.stringify(log).includes(user.credentialVersion));
    });
}

test("new passwords reject empty values, wrong types, mismatch and whitespace at any position", async () => {
    const fixture = setup();
    for (const password of [
        "",
        " ",
        " 123",
        "123 ",
        "12 3",
        "1\t2",
        "1\n2",
        "1\u00a02",
        "1\u30002",
        null,
        [],
        {},
    ]) {
        const body = { newPassword: password, confirmPassword: password };
        await assert.rejects(
            fixture.admin.resetPassword(targetId, body, actorId),
            { statusCode: 400 },
        );
        await assert.rejects(
            fixture.own.changePassword(targetId, {
                ...body,
                currentPassword: "target-old-123",
            }),
            { statusCode: 400 },
        );
    }
    await assert.rejects(
        fixture.admin.resetPassword(
            targetId,
            { ...resetBody, confirmPassword: "2" },
            actorId,
        ),
        { statusCode: 400 },
    );
    await assert.rejects(
        fixture.own.changePassword(targetId, {
            ...changeBody,
            currentPassword: "wrong",
        }),
        { statusCode: 400 },
    );
    assert.equal(fixture.state().logs.length, 0);
    assert.equal(fixture.state().users[1].password, targetHash);
});

test("reset can reissue the current password and still revokes old sessions", async () => {
    const fixture = setup();
    await fixture.admin.resetPassword(
        targetId,
        { newPassword: "target-old-123", confirmPassword: "target-old-123" },
        actorId,
    );
    assert.ok(
        await comparePassword(
            "target-old-123",
            fixture.state().users[1].password,
        ),
    );
    assert.ok(fixture.state().users[1].credentialVersion);
});

test("reset still requires an active Admin; cannot reset self, archived or missing accounts", async () => {
    for (const options of [
        { actorRole: "TEACHER" },
        { actorRole: "STUDENT" },
        { actorArchived: true },
    ]) {
        await assert.rejects(
            setup(options).admin.resetPassword(targetId, resetBody, actorId),
            { statusCode: 403 },
        );
    }
    await assert.rejects(
        setup().admin.resetPassword(actorId, resetBody, actorId),
        { statusCode: 400 },
    );
    await assert.rejects(
        setup({ archived: true }).admin.resetPassword(
            targetId,
            resetBody,
            actorId,
        ),
        { statusCode: 404 },
    );
    await assert.rejects(
        setup().admin.resetPassword("c".repeat(24), resetBody, actorId),
        { statusCode: 404 },
    );
});

test("audit failure rolls back password, version and audit for change and reset", async () => {
    const fixture = setup({ auditFails: true });
    await assert.rejects(
        fixture.own.changePassword(targetId, changeBody),
        /Audit failed/,
    );
    await assert.rejects(
        fixture.admin.resetPassword(targetId, resetBody, actorId),
        /Audit failed/,
    );
    assert.equal(fixture.state().users[1].password, targetHash);
    assert.equal(fixture.state().users[1].credentialVersion, null);
    assert.equal(fixture.state().logs.length, 0);
});

test("long passwords authenticate the full input while existing bcrypt hashes still work", async () => {
    const prefix = "a".repeat(72);
    const first = prefix + "x";
    const second = prefix + "y";
    const hash = await hashPassword(first);
    assert.ok(await comparePassword(first, hash));
    assert.equal(await comparePassword(second, hash), false);
    assert.equal(await comparePassword(prefix, hash), false);
    assert.ok(await comparePassword("target-old-123", targetHash));
    const fixture = setup({ role: "STUDENT" });
    const unicodePassword = "ລ".repeat(1000);
    await fixture.admin.resetPassword(
        targetId,
        { newPassword: unicodePassword, confirmPassword: unicodePassword },
        actorId,
    );
    assert.ok(
        await comparePassword(
            unicodePassword,
            fixture.state().users[1].password,
        ),
    );
});

test("legacy tokens remain valid until a password change; only matching versions work afterward", () => {
    assert.equal(hasCurrentCredentials({}, {}), true);
    assert.equal(hasCurrentCredentials({}, { credentialVersion: null }), true);
    assert.equal(
        hasCurrentCredentials({}, { credentialVersion: "new" }),
        false,
    );
    assert.equal(
        hasCurrentCredentials(
            { credentialVersion: "old" },
            { credentialVersion: "new" },
        ),
        false,
    );
    assert.equal(
        hasCurrentCredentials(
            { credentialVersion: "new" },
            { credentialVersion: "new" },
        ),
        true,
    );
});
