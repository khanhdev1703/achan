import test from "node:test";
import assert from "node:assert/strict";
import { comparePassword } from "../src/utils/password.js";
import { createAdminWorkspace } from "../src/modules/admin/admin.workspace.js";

const adminId = "a".repeat(24);
const userId = "b".repeat(24);
const teacherId = "c".repeat(24);
const courseId = "d".repeat(24);
const pick = (record, select) =>
    !record
        ? null
        : select
          ? Object.fromEntries(
                Object.keys(select)
                    .filter((key) => select[key])
                    .map((key) => [key, record[key]]),
            )
          : { ...record };
const setup = ({
    auditFails = false,
    target = {},
    teacher = {},
    courseCount = 0,
    learningCount = 0,
} = {}) => {
    let state = {
        users: [
            {
                id: adminId,
                name: "Admin",
                email: "admin@example.test",
                role: "ADMIN",
                isDelete: false,
            },
            {
                id: userId,
                name: "Học sinh",
                email: "student@example.test",
                role: "STUDENT",
                password: "secret",
                studentCode: "HS0001",
                isDelete: false,
                ...target,
            },
            {
                id: teacherId,
                name: "Giáo viên",
                email: "teacher@example.test",
                role: "TEACHER",
                isDelete: false,
                ...teacher,
            },
        ],
        courses: [
            {
                id: courseId,
                title: "Tiếng Lào",
                teacherId,
                price: 299,
                durationMonths: 6,
                status: true,
                isDelete: false,
            },
        ],
        logs: [],
    };
    const models = (draft) => ({
        user: {
            findUnique: async ({ where, select }) =>
                pick(
                    draft.users.find((item) => item.id === where.id),
                    select,
                ),
            create: async ({ data, select }) => {
                const user = { id: "e".repeat(24), isDelete: false, ...data };
                draft.users.push(user);
                return pick(user, select);
            },
            update: async ({ where, data, select }) =>
                pick(
                    Object.assign(
                        draft.users.find((item) => item.id === where.id),
                        data,
                    ),
                    select,
                ),
        },
        course: {
            findUnique: async ({ where }) =>
                draft.courses.find((item) => item.id === where.id),
            count: async () => courseCount,
            create: async ({ data }) => {
                const item = { id: "f".repeat(24), isDelete: false, ...data };
                draft.courses.push(item);
                return item;
            },
            update: async ({ where, data }) => {
                const index = draft.courses.findIndex(
                    (item) => item.id === where.id,
                );
                draft.courses[index] = { ...draft.courses[index], ...data };
                return draft.courses[index];
            },
        },
        ...Object.fromEntries(
            [
                "enrollment",
                "lessonProgress",
                "quizAttempt",
                "certificate",
                "enrollmentRequest",
                "studyActivity",
            ].map((model) => [model, { count: async () => learningCount }]),
        ),
        adminAuditLog: {
            create: async ({ data }) => {
                if (auditFails) throw new Error("audit unavailable");
                draft.logs.push(data);
                return data;
            },
        },
    });
    const db = {
        async $transaction(action) {
            const draft = structuredClone(state);
            const result = await action(models(draft));
            state = draft;
            return result;
        },
    };
    return { service: createAdminWorkspace(db), state: () => state };
};

test("admin: create hashes password and never exposes it in response/audit", async () => {
    const { service, state } = setup();
    const user = await service.saveUser(
        null,
        {
            name: " Học sinh mới ",
            email: " NEW@EXAMPLE.TEST ",
            role: "STUDENT",
            password: "test-pass-123",
            reason: "Tạo tài khoản",
        },
        adminId,
    );
    assert.equal(user.email, "new@example.test");
    assert.equal(user.name, "Học sinh mới");
    assert.match(user.studentCode, /^HS[A-F0-9]{10}$/);
    assert.equal(user.password, undefined);
    assert.ok(
        await comparePassword("test-pass-123", state().users.at(-1).password),
    );
    assert.equal(state().logs[0].action, "CREATE");
    assert.ok(!JSON.stringify(state().logs).includes("test-pass-123"));
    assert.ok(!Object.hasOwn(state().logs[0].after, "password"));
});

test("admin: updating and archiving account writes before/after snapshots", async () => {
    const { service, state } = setup();
    await service.saveUser(
        userId,
        { name: "Tên mới", reason: "Sửa tên" },
        adminId,
    );
    assert.equal(state().logs[0].before.name, "Học sinh");
    assert.equal(state().logs[0].after.name, "Tên mới");
    await service.saveUser(
        userId,
        { isDelete: true, reason: "Lưu trữ theo yêu cầu" },
        adminId,
    );
    assert.equal(state().logs[1].action, "ARCHIVE");
    await service.saveUser(
        userId,
        { isDelete: false, reason: "Khôi phục theo yêu cầu" },
        adminId,
    );
    assert.equal(state().logs[2].action, "RESTORE");
    assert.equal(
        state().users.find((item) => item.id === userId).password,
        "secret",
    );
});

test("admin: audit failure rolls back both account and course changes", async () => {
    const { service, state } = setup({ auditFails: true });
    await assert.rejects(
        service.saveUser(userId, { isDelete: true, reason: "Test" }, adminId),
        /audit unavailable/,
    );
    assert.equal(
        state().users.find((item) => item.id === userId).isDelete,
        false,
    );
    await assert.rejects(
        service.saveCourse(
            courseId,
            { title: "Thay đổi", reason: "Test" },
            adminId,
        ),
        /audit unavailable/,
    );
    assert.equal(state().courses[0].title, "Tiếng Lào");
    assert.equal(state().logs.length, 0);
});

test("admin: cannot demote/archive current administrator", async () => {
    const { service, state } = setup();
    for (const change of [{ role: "STUDENT" }, { isDelete: true }]) {
        await assert.rejects(
            service.saveUser(adminId, { ...change, reason: "Test" }, adminId),
            /tài khoản đang đăng nhập/,
        );
    }
    assert.equal(state().users[0].role, "ADMIN");
    assert.equal(state().users[0].isDelete, false);
    assert.equal(state().logs.length, 0);
});

test("admin: rechecks actor role and archived state inside transaction", async () => {
    const { service } = setup();
    await assert.rejects(
        service.saveUser(userId, { name: "X", reason: "Test" }, teacherId),
        { statusCode: 403 },
    );
    await assert.rejects(
        service.saveCourse(courseId, { status: false, reason: "Test" }, userId),
        { statusCode: 403 },
    );
});

test("admin: cannot change teacher role while any course is assigned", async () => {
    const { service } = setup({ target: { role: "TEACHER" }, courseCount: 1 });
    await assert.rejects(
        service.saveUser(userId, { role: "ADMIN", reason: "Test" }, adminId),
        /chuyển khóa/,
    );
});

test("admin: cannot change student role when learning history exists", async () => {
    const { service } = setup({ learningCount: 1 });
    await assert.rejects(
        service.saveUser(userId, { role: "TEACHER", reason: "Test" }, adminId),
        /dữ liệu học tập/,
    );
});

test("admin: course owner must be an active teacher", async () => {
    const { service } = setup({ teacher: { isDelete: true } });
    await assert.rejects(
        service.saveCourse(
            null,
            { title: "Mới", teacherId, reason: "Test" },
            adminId,
        ),
        /giáo viên đang hoạt động/,
    );
    await assert.rejects(
        service.saveCourse(
            courseId,
            { teacherId: userId, reason: "Test" },
            adminId,
        ),
        /giáo viên đang hoạt động/,
    );
});

test("admin: course edits/archive/restore are audited without deleting lessons", async () => {
    const { service, state } = setup();
    await service.saveCourse(
        courseId,
        { status: false, price: 499, durationMonths: 3, reason: "Đợt học mới" },
        adminId,
    );
    assert.equal(state().logs[0].before.price, 299);
    assert.equal(state().logs[0].after.price, 499);
    await service.saveCourse(
        courseId,
        { isDelete: true, reason: "Lưu trữ" },
        adminId,
    );
    assert.equal(state().logs[1].action, "ARCHIVE");
    await service.saveCourse(
        courseId,
        { isDelete: false, reason: "Khôi phục" },
        adminId,
    );
    assert.equal(state().courses.length, 1);
    assert.equal(state().courses[0].status, false);
    assert.equal(state().logs[2].action, "RESTORE");
});

test("admin: giá gốc phải lớn hơn giá khuyến mãi và bị bỏ khi đổi giá", async () => {
    const { service, state } = setup();

    await service.saveCourse(
        courseId,
        { price: 299, listPrice: 599, reason: "Mở khuyến mãi" },
        adminId,
    );
    assert.equal(state().courses[0].listPrice, 599);
    assert.equal(state().logs[0].after.listPrice, 599);

    await assert.rejects(
        service.saveCourse(
            courseId,
            { price: 599, listPrice: 599, reason: "Thử" },
            adminId,
        ),
        /Giá gốc phải lớn hơn giá khuyến mãi/,
    );

    await service.saveCourse(
        courseId,
        { price: 699, reason: "Tăng giá" },
        adminId,
    );
    assert.equal(state().courses[0].listPrice, null);

    await service.saveCourse(
        courseId,
        { listPrice: 999, reason: "Mở khuyến mãi" },
        adminId,
    );
    assert.equal(state().courses[0].listPrice, 999);

    await service.saveCourse(
        courseId,
        { price: 0, reason: "Chuyển miễn phí" },
        adminId,
    );
    assert.equal(state().courses[0].listPrice, null);
});

test("admin: validates reason, email, IDs, boolean and monetary bounds", async () => {
    const { service } = setup();
    for (const change of [
        { reason: " " },
        { email: "bad", reason: "Test" },
        { role: "OWNER", reason: "Test" },
        { isDelete: "true", reason: "Test" },
    ])
        await assert.rejects(service.saveUser(userId, change, adminId), {
            statusCode: 400,
        });
    for (const change of [
        { price: -1 },
        { price: 1.5 },
        { durationMonths: -1 },
        { status: "true" },
    ])
        await assert.rejects(
            service.saveCourse(
                courseId,
                { ...change, reason: "Test" },
                adminId,
            ),
            { statusCode: 400 },
        );
    await assert.rejects(
        service.saveUser("invalid", { name: "X", reason: "Test" }, adminId),
        { statusCode: 400 },
    );
    await assert.rejects(
        service.saveUser(
            null,
            {
                name: "X",
                email: "x@example.test",
                role: "ADMIN",
                password: "",
                reason: "Test",
            },
            adminId,
        ),
        { statusCode: 400 },
    );
    await assert.rejects(
        service.saveUser(
            null,
            {
                name: "X",
                email: "x@example.test",
                role: "ADMIN",
                password: "pass word",
                reason: "Test",
            },
            adminId,
        ),
        { statusCode: 400 },
    );
});

test("admin: user list applies server pagination, role, state, search and safe projection", async () => {
    let listQuery;
    let countQuery;
    const service = createAdminWorkspace({
        user: {
            findMany: async (args) => {
                listQuery = args;
                return [];
            },
            count: async (args) => {
                countQuery = args;
                return 25;
            },
        },
    });
    const result = await service.users({
        role: "STUDENT",
        state: "archived",
        q: "  Achan ",
        page: "2",
    });
    assert.equal(result.totalPages, 3);
    assert.equal(listQuery.skip, 12);
    assert.equal(listQuery.take, 12);
    assert.equal(listQuery.where.role, "STUDENT");
    assert.equal(listQuery.where.isDelete, true);
    assert.equal(listQuery.where.OR[0].name.contains, "Achan");
    assert.deepEqual(countQuery.where, listQuery.where);
    assert.equal(listQuery.select.password, undefined);
});

test("admin: summary fills seven Vietnam calendar dates when activity is empty", async () => {
    const empty = { count: async () => 0, findMany: async () => [] };
    const service = createAdminWorkspace({
        user: empty,
        course: empty,
        enrollment: empty,
        enrollmentRequest: empty,
        certificate: empty,
        studyActivity: { groupBy: async () => [] },
    });
    const result = await service.summary();
    assert.equal(result.daily.length, 7);
    assert.match(result.daily[0].date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(result.daily[0].students, 0);
    assert.equal(result.students, 0);
});

test("admin: transaction conflicts and duplicate email have useful client errors", async () => {
    for (const code of ["P2002", "P2034"]) {
        const service = createAdminWorkspace({
            $transaction: async () => {
                throw Object.assign(new Error("DB"), { code });
            },
        });
        await assert.rejects(
            service.saveUser(userId, { name: "X", reason: "Test" }, adminId),
            { statusCode: 409 },
        );
    }
});

test("admin: preserves support for unlimited course access (zero months)", async () => {
    const { service, state } = setup();
    await service.saveCourse(
        courseId,
        { durationMonths: 0, reason: "Không giới hạn thời hạn" },
        adminId,
    );
    assert.equal(state().courses[0].durationMonths, 0);
    assert.equal(state().logs[0].after.durationMonths, 0);
});
