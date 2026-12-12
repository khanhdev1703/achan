import { randomUUID } from "node:crypto";
import path from "node:path";
import { prisma } from "../../config/database.js";
import AppError from "../../utils/appError.js";

const visibleGift = { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] };
const activeGift = { ...visibleGift, closedAt: null };
const recipientCount = { select: { grants: true } };
const giftFields = {
    id: true, courseId: true, name: true, description: true, type: true,
    publishedAt: true, closedAt: true,
};

function readLink(value) {
    if (typeof value !== "string" || value.length > 2048) {
        throw new AppError("Liên kết quà tặng không hợp lệ.", 400);
    }
    let url;
    try {
        url = new URL(value.trim());
    } catch {
        throw new AppError("Nhập liên kết đầy đủ bắt đầu bằng http:// hoặc https://.", 400);
    }
    if (!/^https?:\/\//i.test(value.trim()) ||
        !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.href.length > 2048) {
        throw new AppError("Chỉ hỗ trợ liên kết HTTP hoặc HTTPS hợp lệ.", 400);
    }
    return url.href;
}

const types = {
    FILE: {
        read({ file }) {
            if (!file?.size) throw new AppError("Chọn tệp quà tặng có nội dung.", 400);
            return {
                key: randomUUID(),
                filename: file.originalname,
                size: file.size,
                format: path.extname(file.originalname).slice(1).toUpperCase().slice(0, 12),
            };
        },
        present: ({ filename, size, format }) => ({ filename, size, format }),
    },
    LINK: {
        read({ url, file }) {
            if (file) throw new AppError("Chọn loại Tệp nếu muốn đính kèm tệp.", 400);
            return { url: readLink(url) };
        },
        present: ({ url }) => ({ url }),
    },
};

export function validateGift({ name, description, type, publishKey, includeCurrent, url, file }, { editing = false } = {}) {
    const title = typeof name === "string" ? name.trim() : "";
    const summary = typeof description === "string" ? description.trim() : "";
    if (!title || title.length > 120 || summary.length > 300) {
        throw new AppError("Nhập tên quà tối đa 120 ký tự và mô tả tối đa 300 ký tự.", 400);
    }
    if (!editing && (typeof publishKey !== "string" || !/^[a-f0-9-]{36}$/i.test(publishKey))) {
        throw new AppError("Mã công bố quà không hợp lệ.", 400);
    }
    if (typeof type !== "string" || !Object.hasOwn(types, type)) {
        throw new AppError("Loại quà tặng không được hỗ trợ.", 400);
    }
    return {
        name: title, description: summary || null, type,
        ...(!editing ? { publishKey, includeCurrent: includeCurrent === "true" } : {}),
        payload: editing && type === "FILE" && !file ? null : types[type].read({ url, file }),
    };
}

function presentGift(gift) {
    const { id, courseId, name, description, type, publishedAt, closedAt, payload, _count } = gift;
    return {
        id, courseId, name, description, type, publishedAt, closedAt,
        ...(_count ? { recipientCount: _count.grants } : {}),
        details: Object.hasOwn(types, type) ? types[type].present(payload) : {},
    };
}

async function getCourse(db, courseId, teacherId) {
    const course = await db.course.findUnique({
        where: { id: courseId },
        select: { id: true, title: true, teacherId: true, isDelete: true, updatedAt: true },
    });
    if (!course || course.isDelete) throw new AppError("Không tìm thấy khóa học.", 404);
    if (teacherId && course.teacherId !== teacherId) {
        throw new AppError("Bạn không có quyền quản lý quà của khóa này.", 403);
    }
    return course;
}

async function lockGiftDistribution(tx, course) {
    // A write conflict makes publication and enrollment retry from a fresh snapshot.
    await tx.course.update({
        where: { id: course.id },
        data: { giftRevision: randomUUID(), updatedAt: course.updatedAt },
        select: { id: true },
    });
}

async function mutateGift(db, courseId, giftId, teacherId, action) {
    try {
        return await db.$transaction(async (tx) => {
            const course = await getCourse(tx, courseId, teacherId);
            const gift = await tx.courseGift.findFirst({ where: { id: giftId, courseId } });
            if (!gift) throw new AppError("Không tìm thấy quà tặng.", 404);
            await lockGiftDistribution(tx, course);
            return action(tx, gift);
        });
    } catch (error) {
        if (error.code === "P2034") throw new AppError("Khóa học vừa thay đổi. Vui lòng thử lại.", 409);
        throw error;
    }
}

export async function grantEnrollmentGifts(tx, course, studentId) {
    await lockGiftDistribution(tx, course);
    const gifts = await tx.courseGift.findMany({
        where: { courseId: course.id, ...activeGift, grants: { none: { studentId } } },
        select: { id: true },
    });
    if (!gifts.length) return 0;
    const result = await tx.courseGiftGrant.createMany({
        data: gifts.map(({ id }) => ({ giftId: id, studentId })),
    });
    return result.count;
}

export async function getCourseGiftCounts(studentId, courseIds) {
    if (!courseIds.length) return new Map();
    const grants = await prisma.courseGiftGrant.findMany({
        where: { studentId, gift: { ...visibleGift, courseId: { in: courseIds } } },
        select: { gift: { select: { courseId: true } } },
    });
    const counts = new Map();
    for (const { gift: { courseId } } of grants) {
        counts.set(courseId, (counts.get(courseId) ?? 0) + 1);
    }
    return counts;
}

export function createCourseGiftService(db = prisma) {
    return {
        async assertOwner(courseId, teacherId) {
            await getCourse(db, courseId, teacherId);
        },
        async preview(courseId) {
            await getCourse(db, courseId);
            return db.courseGift.findMany({
                where: { courseId, ...activeGift },
                select: giftFields,
                orderBy: { publishedAt: "desc" },
            });
        },
        async manage(courseId, teacherId) {
            await getCourse(db, courseId, teacherId);
            const gifts = await db.courseGift.findMany({
                where: { courseId, ...visibleGift },
                select: { ...giftFields, payload: true, _count: recipientCount },
                orderBy: { publishedAt: "desc" },
            });
            return gifts.map(presentGift);
        },
        async publish(courseId, teacherId, { includeCurrent, ...data }) {
            try {
                return await db.$transaction(async (tx) => {
                    const course = await getCourse(tx, courseId, teacherId);
                    const prior = await tx.courseGift.findUnique({
                        where: { publishKey: data.publishKey },
                        include: { _count: recipientCount },
                    });
                    if (prior) {
                        if (prior.courseId !== courseId) throw new AppError("Mã công bố đã được sử dụng.", 409);
                        if (prior.deletedAt) throw new AppError("Quà tặng này đã bị xóa.", 410);
                        return { created: false, gift: presentGift(prior) };
                    }
                    await lockGiftDistribution(tx, course);
                    const gift = await tx.courseGift.create({ data: { ...data, courseId, closedAt: null, deletedAt: null } });
                    let granted = 0;
                    if (includeCurrent) {
                        const students = await tx.enrollment.findMany({
                            where: { courseId, expiresAt: { gt: gift.publishedAt }, student: { isDelete: false, role: "STUDENT" } },
                            select: { studentId: true },
                        });
                        if (students.length) {
                            const result = await tx.courseGiftGrant.createMany({
                                data: students.map(({ studentId }) => ({ studentId, giftId: gift.id })),
                            });
                            granted = result.count;
                        }
                    }
                    return { created: true, gift: presentGift({ ...gift, _count: { grants: granted } }) };
                });
            } catch (error) {
                if (["P2002", "P2034"].includes(error.code)) {
                    throw new AppError("Khóa học vừa thay đổi. Vui lòng thử công bố lại.", 409);
                }
                throw error;
            }
        },
        async update(courseId, giftId, teacherId, input) {
            return mutateGift(db, courseId, giftId, teacherId, async (tx, gift) => {
                if (gift.deletedAt) throw new AppError("Quà tặng này đã bị xóa.", 404);
                const keepFile = input.type === "FILE" && !input.payload;
                if (keepFile && gift.type !== "FILE") {
                    throw new AppError("Chọn tệp quà tặng có nội dung.", 400);
                }
                const updated = await tx.courseGift.update({
                    where: { id: giftId },
                    data: { ...input, payload: keepFile ? gift.payload : input.payload },
                    include: { _count: recipientCount },
                });
                return {
                    gift: presentGift(updated),
                    discardedKey: gift.type === "FILE" && !keepFile ? gift.payload.key : null,
                };
            });
        },
        async stop(courseId, giftId, teacherId) {
            return mutateGift(db, courseId, giftId, teacherId, async (tx, gift) => {
                if (gift.deletedAt) throw new AppError("Quà tặng này đã bị xóa.", 404);
                if (gift.closedAt) return;
                await tx.courseGift.update({ where: { id: giftId }, data: { closedAt: new Date() } });
            });
        },
        async remove(courseId, giftId, teacherId) {
            return mutateGift(db, courseId, giftId, teacherId, async (tx, gift) => {
                if (!gift.deletedAt) {
                    await tx.courseGift.update({ where: { id: giftId }, data: { deletedAt: new Date() } });
                }
                return gift.type === "FILE" ? gift.payload.key : null;
            });
        },
        async received(courseId, studentId) {
            const course = await getCourse(db, courseId);
            const grants = await db.courseGiftGrant.findMany({
                where: { studentId, gift: { ...visibleGift, courseId } },
                select: { gift: { select: { ...giftFields, payload: true } } },
                orderBy: { grantedAt: "desc" },
            });
            return { courseTitle: course.title, gifts: grants.map(({ gift }) => presentGift(gift)) };
        },
        async file(giftId, studentId) {
            const grant = await db.courseGiftGrant.findUnique({
                where: { studentId_giftId: { studentId, giftId } },
                select: { gift: { select: { type: true, payload: true, deletedAt: true, course: { select: { isDelete: true } } } } },
            });
            if (grant?.gift?.type !== "FILE" || grant.gift.deletedAt || grant.gift.course.isDelete) {
                throw new AppError("Không tìm thấy tệp quà tặng.", 404);
            }
            return grant.gift.payload;
        },
    };
}

export default createCourseGiftService();
