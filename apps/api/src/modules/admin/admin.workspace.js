import { randomBytes, randomUUID } from "node:crypto";
import AppError from "../../utils/appError.js";
import { hashPassword, validateNewPassword } from "../../utils/password.js";

const roles = ["STUDENT", "TEACHER", "ADMIN"];
const userSelect = {
    id: true,
    name: true,
    email: true,
    role: true,
    avatar: true,
    studentCode: true,
    isDelete: true,
    createdAt: true,
    updatedAt: true,
};
const userCounts = {
    courses: true,
    enrollments: true,
    certificates: true,
    quizAttempts: true,
};
const courseCounts = { lessons: true, enrollments: true, certificates: true };
const teacherSelect = { id: true, name: true, email: true, avatar: true };
const fail = (message, code = 400) => {
    throw new AppError(message, code);
};
const idOf = (id) => {
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id))
        fail("ID không hợp lệ.");
    return id;
};
const textOf = (value, label, max = 200) => {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max)
        fail(`${label} phải có từ 1 đến ${max} ký tự.`);
    return value.trim();
};
const boolOf = (value, label) => {
    if (typeof value !== "boolean") fail(`${label} không hợp lệ.`);
    return value;
};
const numberOf = (value, label, min, max) => {
    if (!Number.isSafeInteger(value) || value < min || value > max)
        fail(`${label} phải là số nguyên từ ${min} đến ${max}.`);
    return value;
};
const paging = (query) => {
    const page = Math.min(
        100000,
        Math.max(1, Number.parseInt(query.page, 10) || 1),
    );
    const limit = 12;
    return { page, limit, skip: (page - 1) * limit, take: limit };
};
const resultPage = (items, total, p) => ({
    items,
    total,
    page: p.page,
    totalPages: Math.max(1, Math.ceil(total / p.limit)),
});
const keyword = (q) => (typeof q === "string" ? q.trim().slice(0, 100) : "");
const stateFilter = (state) =>
    state === "archived"
        ? { isDelete: true }
        : state === "all"
          ? {}
          : { isDelete: false };
const search = (q, fields) =>
    q
        ? {
              OR: fields.map((field) => ({
                  [field]: { contains: q, mode: "insensitive" },
              })),
          }
        : {};
const snapshot = (record, keys) =>
    Object.fromEntries(keys.map((key) => [key, record[key] ?? null]));
const userSnapshot = (record) =>
    snapshot(record, ["name", "email", "role", "isDelete", "studentCode"]);
const courseSnapshot = (record) =>
    snapshot(record, [
        "title",
        "teacherId",
        "description",
        "price",
        "listPrice",
        "durationMonths",
        "status",
        "isDelete",
    ]);
const dateKey = (date) =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);

// Injectable database makes transaction/permission failures testable without a live DB.
export const createAdminWorkspace = (db) => {
    const actorIn = async (tx, actorId) => {
        const actor = await tx.user.findUnique({
            where: { id: idOf(actorId) },
            select: userSelect,
        });
        if (!actor || actor.isDelete || actor.role !== "ADMIN")
            fail("Bạn không có quyền quản trị.", 403);
        // Acquire a write on the actor too: two admins cannot concurrently remove
        // each other's privileges under MongoDB snapshot isolation (write skew).
        await tx.user.update({
            where: { id: actor.id },
            data: { updatedAt: new Date() },
            select: { id: true },
        });
        return actor;
    };
    const write = async (actorId, work) => {
        try {
            return await db.$transaction(async (tx) =>
                work(tx, await actorIn(tx, actorId)),
            );
        } catch (error) {
            if (error.code === "P2002")
                fail("Email hoặc mã học sinh đã tồn tại.", 409);
            if (error.code === "P2034")
                fail(
                    "Dữ liệu vừa được thay đổi. Vui lòng tải lại và thử lại.",
                    409,
                );
            throw error;
        }
    };
    const audit = (tx, actor, entity, before, after, reason) =>
        tx.adminAuditLog.create({
            data: {
                actorId: actor.id,
                actorName: actor.name,
                entity,
                entityId: after.id,
                entityName: entity === "user" ? after.name : after.title,
                action: !before
                    ? "CREATE"
                    : before.isDelete !== after.isDelete
                      ? after.isDelete
                          ? "ARCHIVE"
                          : "RESTORE"
                      : "UPDATE",
                reason,
                before: before
                    ? entity === "user"
                        ? userSnapshot(before)
                        : courseSnapshot(before)
                    : undefined,
                after:
                    entity === "user"
                        ? userSnapshot(after)
                        : courseSnapshot(after),
            },
        });
    const requireTeacher = async (tx, teacherId) => {
        const teacher = await tx.user.findUnique({
            where: { id: idOf(teacherId) },
            select: userSelect,
        });
        if (!teacher || teacher.isDelete || teacher.role !== "TEACHER")
            fail("Vui lòng chọn một giáo viên đang hoạt động.");
    };
    return {
        async resetPassword(id, body = {}, actorId) {
            idOf(id);
            const reason = "Quản trị viên cấp lại mật khẩu";
            validateNewPassword(body.newPassword, body.confirmPassword);
            const password = await hashPassword(body.newPassword);
            return write(actorId, async (tx, actor) => {
                if (id === actor.id)
                    fail(
                        "Hãy dùng chức năng Đổi mật khẩu cho tài khoản của bạn.",
                    );
                const target = await tx.user.findUnique({
                    where: { id },
                    select: {
                        id: true,
                        name: true,
                        role: true,
                        isDelete: true,
                    },
                });
                if (!target || target.isDelete)
                    fail("Không tìm thấy tài khoản đang hoạt động.", 404);
                if (!roles.includes(target.role))
                    fail("Vai trò tài khoản không hợp lệ.");
                await tx.user.update({
                    where: { id },
                    data: { password, credentialVersion: randomUUID() },
                });
                await tx.adminAuditLog.create({
                    data: {
                        actorId: actor.id,
                        actorName: actor.name,
                        entity: "user",
                        entityId: target.id,
                        entityName: target.name,
                        action: "PASSWORD_RESET",
                        reason,
                    },
                });
                return { id: target.id };
            });
        },
        async summary() {
            const now = new Date();
            const keys = Array.from({ length: 7 }, (_, i) =>
                dateKey(new Date(now.getTime() - (6 - i) * 86400000)),
            );
            const [
                students,
                teachers,
                courses,
                pending,
                enrollments,
                certificates,
                daily,
                requests,
                recentUsers,
            ] = await Promise.all([
                db.user.count({ where: { role: "STUDENT", isDelete: false } }),
                db.user.count({ where: { role: "TEACHER", isDelete: false } }),
                db.course.count({ where: { status: true, isDelete: false } }),
                db.enrollmentRequest.count({
                    where: {
                        status: "PENDING",
                        course: { isDelete: false },
                        student: { isDelete: false },
                    },
                }),
                db.enrollment.count({
                    where: {
                        expiresAt: { gt: now },
                        course: { isDelete: false },
                        student: { isDelete: false },
                    },
                }),
                db.certificate.count(),
                db.studyActivity.groupBy({
                    by: ["dateKey"],
                    where: { dateKey: { gte: keys[0], lte: keys[6] } },
                    _sum: {
                        studySeconds: true,
                        completedLessons: true,
                        quizSubmissions: true,
                    },
                    _count: { _all: true },
                }),
                db.enrollmentRequest.findMany({
                    where: {
                        status: "PENDING",
                        course: { isDelete: false },
                        student: { isDelete: false },
                    },
                    include: {
                        student: { select: teacherSelect },
                        course: {
                            select: {
                                id: true,
                                title: true,
                                teacher: { select: teacherSelect },
                            },
                        },
                    },
                    orderBy: { createdAt: "asc" },
                    take: 5,
                }),
                db.user.findMany({
                    where: { isDelete: false },
                    select: userSelect,
                    orderBy: { createdAt: "desc" },
                    take: 5,
                }),
            ]);
            return {
                students,
                teachers,
                courses,
                pending,
                enrollments,
                certificates,
                requests,
                recentUsers,
                daily: keys.map((key) => {
                    const row = daily.find((item) => item.dateKey === key);
                    return {
                        date: key,
                        students: row?._count._all || 0,
                        studySeconds: row?._sum.studySeconds || 0,
                        lessons: row?._sum.completedLessons || 0,
                        quizzes: row?._sum.quizSubmissions || 0,
                    };
                }),
            };
        },
        async users(query = {}) {
            if (query.role && !roles.includes(query.role))
                fail("Vai trò không hợp lệ.");
            const p = paging(query);
            const where = {
                ...stateFilter(query.state),
                ...(query.role ? { role: query.role } : {}),
                ...search(keyword(query.q), ["name", "email", "studentCode"]),
            };
            const [items, total] = await Promise.all([
                db.user.findMany({
                    where,
                    select: { ...userSelect, _count: { select: userCounts } },
                    orderBy: { createdAt: "desc" },
                    skip: p.skip,
                    take: p.take,
                }),
                db.user.count({ where }),
            ]);
            return resultPage(items, total, p);
        },
        async user(id) {
            const user = await db.user.findUnique({
                where: { id: idOf(id) },
                select: { ...userSelect, _count: { select: userCounts } },
            });
            if (!user) fail("Không tìm thấy người dùng.", 404);
            const [enrollments, courses, attempts] = await Promise.all([
                db.enrollment.findMany({
                    where: { studentId: id },
                    include: {
                        course: {
                            select: { id: true, title: true, isDelete: true },
                        },
                    },
                    orderBy: { enrolledAt: "desc" },
                    take: 20,
                }),
                db.course.findMany({
                    where: { teacherId: id },
                    include: { _count: { select: courseCounts } },
                    orderBy: { createdAt: "desc" },
                    take: 20,
                }),
                db.quizAttempt.findMany({
                    where: { studentId: id, submittedAt: { not: null } },
                    select: {
                        id: true,
                        score: true,
                        submittedAt: true,
                        quiz: { select: { title: true } },
                    },
                    orderBy: { submittedAt: "desc" },
                    take: 20,
                }),
            ]);
            return { ...user, enrollments, courses, attempts };
        },
        async sessions(query = {}) {
            const p = paging(query);
            const now = new Date();
            const q = keyword(query.q);
            const state = ["active", "expired", "all"].includes(
                query.state,
            )
                ? query.state
                : "active";
            const where = {
                // Bản ghi cũ trước khi đổi sang mô hình một phiên/tài khoản.
                revokedAt: { isSet: false },
                ...(state === "active"
                    ? { expiresAt: { gt: now } }
                    : state === "expired"
                      ? { expiresAt: { lte: now } }
                        : {}),
                ...(q
                    ? {
                          user: {
                              is: search(q, [
                                  "name",
                                  "email",
                                  "studentCode",
                              ]),
                          },
                      }
                    : {}),
            };
            const [items, total] = await Promise.all([
                db.refreshToken.findMany({
                    where,
                    select: {
                        id: true,
                        userId: true,
                        tokenHash: true,
                        createdAt: true,
                        expiresAt: true,
                        revokedAt: true,
                        user: { select: userSelect },
                    },
                    orderBy: { createdAt: "desc" },
                    skip: p.skip,
                    take: p.take,
                }),
                db.refreshToken.count({ where }),
            ]);
            return resultPage(
                items.map(({ tokenHash, ...session }) => ({
                    ...session,
                    code: tokenHash.slice(0, 8),
                })),
                total,
                p,
            );
        },
        async revokeSession(id, actorId) {
            idOf(id);
            return write(actorId, async (tx, actor) => {
                const session = await tx.refreshToken.findUnique({
                    where: { id },
                    select: {
                        id: true,
                        userId: true,
                        user: { select: { id: true, name: true } },
                    },
                });
                if (!session) fail("Không tìm thấy phiên đăng nhập.", 404);
                const { count } = await tx.refreshToken.deleteMany({
                    where: { id },
                });
                if (!count)
                    fail("Phiên đăng nhập này đã kết thúc.");
                await tx.adminAuditLog.create({
                    data: {
                        actorId: actor.id,
                        actorName: actor.name,
                        entity: "user",
                        entityId: session.userId,
                        entityName: session.user.name,
                        action: "SESSION_REVOKE",
                        reason: "Quản trị viên xoá một phiên đăng nhập",
                    },
                });
                return { id };
            });
        },
        async saveUser(id, body = {}, actorId) {
            const reason = textOf(body.reason, "Lý do", 500);
            const data = {};
            if (!id || body.name !== undefined)
                data.name = textOf(body.name, "Họ tên", 100);
            if (!id || body.email !== undefined) {
                data.email = textOf(body.email, "Email").toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
                    fail("Email không hợp lệ.");
            }
            if (!id || body.role !== undefined) {
                if (!roles.includes(body.role)) fail("Vai trò không hợp lệ.");
                data.role = body.role;
            }
            if (body.isDelete !== undefined)
                data.isDelete = boolOf(body.isDelete, "Trạng thái tài khoản");
            if (!id) {
                validateNewPassword(body.password, body.password);
                data.password = await hashPassword(body.password);
                data.studentCode =
                    data.role === "STUDENT"
                        ? `HS${randomBytes(5).toString("hex").toUpperCase()}`
                        : undefined;
            }
            return write(actorId, async (tx, actor) => {
                const before = id
                    ? await tx.user.findUnique({
                          where: { id: idOf(id) },
                          select: userSelect,
                      })
                    : null;
                if (id && !before) fail("Không tìm thấy người dùng.", 404);
                if (
                    id === actor.id &&
                    (data.isDelete === true ||
                        (data.role && data.role !== "ADMIN"))
                )
                    fail(
                        "Không thể lưu trữ hoặc hạ quyền tài khoản đang đăng nhập.",
                    );
                if (before && data.role && data.role !== before.role) {
                    // Historical teacher/student relations must continue matching the account role.
                    if (
                        before.role === "TEACHER" &&
                        (await tx.course.count({ where: { teacherId: id } }))
                    )
                        fail(
                            "Giáo viên còn phụ trách khóa học. Hãy chuyển khóa sang giáo viên khác trước.",
                        );
                    if (before.role === "STUDENT") {
                        const counts = await Promise.all(
                            [
                                "enrollment",
                                "lessonProgress",
                                "quizAttempt",
                                "certificate",
                                "enrollmentRequest",
                                "studyActivity",
                            ].map((model) =>
                                tx[model].count({ where: { studentId: id } }),
                            ),
                        );
                        if (counts.some(Boolean))
                            fail(
                                "Học sinh đã có dữ liệu học tập, không thể đổi vai trò.",
                            );
                    }
                    if (data.role === "STUDENT" && !before.studentCode)
                        data.studentCode = `HS${randomBytes(5).toString("hex").toUpperCase()}`;
                }
                const after = id
                    ? await tx.user.update({
                          where: { id },
                          data,
                          select: userSelect,
                      })
                    : await tx.user.create({ data, select: userSelect });
                await audit(tx, actor, "user", before, after, reason);
                return after;
            });
        },
        async teachers(query = {}) {
            // Search-backed picker rather than a fixed, truncated list of teachers.
            return this.users({ ...query, role: "TEACHER", state: "active" });
        },
        async courses(query = {}) {
            const p = paging(query);
            const where = {
                ...stateFilter(query.state),
                ...search(keyword(query.q), ["title"]),
                ...(query.teacherId
                    ? { teacherId: idOf(query.teacherId) }
                    : {}),
                ...(query.status === "open"
                    ? { status: true }
                    : query.status === "closed"
                      ? { status: false }
                      : {}),
            };
            const [items, total] = await Promise.all([
                db.course.findMany({
                    where,
                    include: {
                        teacher: { select: teacherSelect },
                        _count: { select: courseCounts },
                    },
                    orderBy: { createdAt: "desc" },
                    skip: p.skip,
                    take: p.take,
                }),
                db.course.count({ where }),
            ]);
            return resultPage(items, total, p);
        },
        async course(id) {
            const course = await db.course.findUnique({
                where: { id: idOf(id) },
                include: {
                    teacher: { select: teacherSelect },
                    _count: {
                        select: { ...courseCounts, enrollmentRequests: true },
                    },
                },
            });
            if (!course) fail("Không tìm thấy khóa học.", 404);
            return course;
        },
        async courseRows(id, section, query = {}) {
            await this.course(id);
            const p = paging(query);
            const configs = {
                lessons: {
                    model: "lesson",
                    where: { courseId: id },
                    orderBy: { order: "asc" },
                    include: {
                        _count: { select: { documents: true } },
                        quiz: {
                            select: {
                                id: true,
                                title: true,
                                isPublished: true,
                                passingScore: true,
                                _count: { select: { questions: true } },
                            },
                        },
                    },
                },
                students: {
                    model: "enrollment",
                    where: { courseId: id },
                    orderBy: { enrolledAt: "desc" },
                    include: { student: { select: userSelect } },
                },
                requests: {
                    model: "enrollmentRequest",
                    where: { courseId: id, status: { not: "CANCELLED" } },
                    orderBy: { createdAt: "desc" },
                    include: { student: { select: userSelect } },
                },
            };
            const config = configs[section];
            if (!config) fail("Nội dung không hợp lệ.", 404);
            const { model, ...args } = config;
            const [items, total] = await Promise.all([
                db[model].findMany({ ...args, skip: p.skip, take: p.take }),
                db[model].count({ where: args.where }),
            ]);
            return resultPage(items, total, p);
        },
        async saveCourse(id, body = {}, actorId) {
            const reason = textOf(body.reason, "Lý do", 500);
            const data = {};
            if (!id || body.title !== undefined)
                data.title = textOf(body.title, "Tên khóa học", 200);
            if (!id || body.teacherId !== undefined)
                data.teacherId = idOf(body.teacherId);
            if (body.description !== undefined) {
                if (
                    body.description !== null &&
                    (typeof body.description !== "string" ||
                        body.description.length > 10000)
                )
                    fail("Mô tả tối đa 10.000 ký tự.");
                data.description = body.description?.trim() || null;
            }
            if (body.price !== undefined)
                data.price = numberOf(
                    body.price,
                    "Học phí (nghìn đồng)",
                    0,
                    1000000,
                );
            if (body.listPrice !== undefined)
                data.listPrice =
                    body.listPrice === null || body.listPrice === ""
                        ? null
                        : numberOf(
                              body.listPrice,
                              "Giá gốc (nghìn đồng)",
                              1,
                              1000000,
                          );
            if (body.durationMonths !== undefined)
                data.durationMonths = numberOf(
                    body.durationMonths,
                    "Thời hạn (tháng)",
                    0,
                    120,
                );
            if (body.status !== undefined)
                data.status = boolOf(body.status, "Trạng thái khóa học");
            if (body.isDelete !== undefined)
                data.isDelete = boolOf(body.isDelete, "Lưu trữ khóa học");
            return write(actorId, async (tx, actor) => {
                const before = id
                    ? await tx.course.findUnique({ where: { id: idOf(id) } })
                    : null;
                if (id && !before) fail("Không tìm thấy khóa học.", 404);
                const nextPrice = data.price ?? before?.price ?? 0;
                if (
                    nextPrice > 0 &&
                    data.listPrice !== undefined &&
                    data.listPrice !== null &&
                    data.listPrice <= nextPrice
                )
                    fail("Giá gốc phải lớn hơn giá khuyến mãi.");
                if (
                    data.price !== undefined &&
                    data.listPrice === undefined &&
                    before?.listPrice &&
                    data.price >= before.listPrice
                )
                    data.listPrice = null;
                if (nextPrice === 0) data.listPrice = null;
                if (
                    data.teacherId &&
                    (!before || data.teacherId !== before.teacherId)
                )
                    await requireTeacher(tx, data.teacherId);
                const after = id
                    ? await tx.course.update({ where: { id }, data })
                    : await tx.course.create({ data });
                await audit(tx, actor, "course", before, after, reason);
                return after;
            });
        },
        async logs(query = {}) {
            const p = paging(query);
            const where = {
                ...search(keyword(query.q), [
                    "actorName",
                    "entityName",
                    "reason",
                ]),
                ...(["user", "course"].includes(query.entity)
                    ? { entity: query.entity }
                    : {}),
                ...(query.entityId ? { entityId: idOf(query.entityId) } : {}),
            };
            const [items, total] = await Promise.all([
                db.adminAuditLog.findMany({
                    where,
                    orderBy: { createdAt: "desc" },
                    skip: p.skip,
                    take: p.take,
                }),
                db.adminAuditLog.count({ where }),
            ]);
            return resultPage(items, total, p);
        },
    };
};
