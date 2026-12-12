import { prisma } from "../../config/database.js";
import AppError from "../../utils/appError.js";
import { addEnrollmentMonths } from "./enrollmentRequest.service.js";
import { emitNotification } from "../notifications/notification.events.js";
import { formatDateVN } from "../notifications/notification.helpers.js";
import { grantEnrollmentGifts } from "../courseGifts/courseGift.service.js";

const studentSelect = { id: true, name: true, studentCode: true, avatar: true };
const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
const normalizeName = (name) => name
    .toLowerCase()
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .replace(/đ/g, "d")
    .normalize("NFC");

export const createTeacherEnrollmentService = (db = prisma, emit = emitNotification, grantGifts = grantEnrollmentGifts) => {
    const ownedCourse = async (client, courseId, teacherId) => {
        if (!validId(courseId)) throw new AppError("Mã khóa học không hợp lệ.", 400);
        const course = await client.course.findUnique({ where: { id: courseId } });
        if (!course || course.isDelete) throw new AppError("Không tìm thấy khóa học.", 404);
        if (course.teacherId !== teacherId) throw new AppError("Bạn không có quyền quản lý khóa học này.", 403);
        return course;
    };
    return {
        async search({ courseId, teacherId, query = "" }) {
            await ownedCourse(db, courseId, teacherId);
            const keyword = typeof query === "string" ? query.trim().slice(0, 100) : null;
            if (keyword === null || keyword.length === 1)
                throw new AppError("Nhập ít nhất 2 ký tự tên hoặc mã học sinh.", 400);
            const students = await db.user.findMany({
                where: { role: "STUDENT", isDelete: false },
                select: { ...studentSelect, createdAt: true },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            });
            const code = keyword.toLowerCase();
            const name = normalizeName(keyword);
            const exactCode = (student) => keyword !== "" && student.studentCode?.toLowerCase() === code;
            const matches = keyword
                ? students.filter((student) => normalizeName(student.name).includes(name) || student.studentCode?.toLowerCase().includes(code))
                : students;
            if (!matches.length) return [];

            const enrollments = await db.enrollment.findMany({
                where: {
                    courseId,
                    ...(keyword && { studentId: { in: matches.map((student) => student.id) } }),
                },
                select: { studentId: true, expiresAt: true },
            });
            const expiryByStudent = new Map(enrollments.map(({ studentId, expiresAt }) => [studentId, expiresAt]));
            const now = Date.now();
            const ordered = matches.map((student) => {
                const expiresAt = expiryByStudent.get(student.id);
                return {
                    ...student,
                    enrollmentStatus: expiresAt ? (expiresAt.getTime() > now ? "ACTIVE" : "EXPIRED") : null,
                };
            }).sort((a, b) => {
                const enrollmentOrder = Number(Boolean(a.enrollmentStatus)) - Number(Boolean(b.enrollmentStatus));
                return enrollmentOrder || Number(exactCode(b)) - Number(exactCode(a));
            });

            if (!keyword) return ordered;
            const results = ordered.slice(0, 20);
            const exactMatch = ordered.find(exactCode);
            if (exactMatch && !results.includes(exactMatch)) {
                // Keep the exact code visible at the end of a full result list.
                results[results.length - 1] = exactMatch;
            }
            return results;
        },
        async add({ courseId, teacherId, studentId, durationMonths }) {
            if (!validId(studentId)) throw new AppError("Mã học sinh không hợp lệ.", 400);
            try {
                const result = await db.$transaction(async (tx) => {
                    const course = await ownedCourse(tx, courseId, teacherId);
                    const student = await tx.user.findUnique({ where: { id: studentId }, select: { ...studentSelect, role: true, isDelete: true } });
                    if (!student || student.isDelete || student.role !== "STUDENT")
                        throw new AppError("Không tìm thấy tài khoản học sinh.", 404);
                    const existing = await tx.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
                    if (existing) throw new AppError("Học sinh đã có trong khóa học. Hãy gia hạn nếu đã hết hạn.", 409);
                    const months = durationMonths;
                    if (!Number.isSafeInteger(months) || months < 1 || months > 2147483647)
                        throw new AppError("Vui lòng nhập số tháng nguyên lớn hơn 0.", 400);
                    const now = new Date();
                    const expiresAt = addEnrollmentMonths(now, months);
                    if (!Number.isFinite(+expiresAt) || (months > 0 && expiresAt.getUTCFullYear() >= 9999))
                        throw new AppError("Thời hạn khóa học quá lớn.", 400);
                    const enrollment = await tx.enrollment.create({ data: { courseId, studentId, enrolledAt: now, expiresAt }, include: { student: { select: studentSelect } } });
                    await tx.enrollmentRequest.updateMany({ where: { courseId, studentId, status: "PENDING", type: "ENROLL" }, data: { status: "APPROVED", reviewedAt: now } });
                    const giftCount = await grantGifts(tx, course, studentId);
                    const notification = await tx.notification.create({
                        data: {
                            recipientId: studentId,
                            type: "COURSE_ENROLLED",
                            title: "Bạn đã được thêm vào khóa học",
                            body: `Khóa "${course.title}" có hạn học đến ${formatDateVN(expiresAt)}.${giftCount ? ` Bạn có ${giftCount} quà tặng mới.` : ""}`,
                            data: { courseId, enrollmentId: enrollment.id, expiresAt: expiresAt.toISOString(), ...(giftCount ? { giftCount } : {}) },
                            dedupeKey: `enrolled:${enrollment.id}`,
                        },
                    });
                    return { enrollment, notification };
                });
                emit(studentId, result.notification);
                return result.enrollment;
            } catch (error) {
                if (["P2002", "P2034"].includes(error.code)) throw new AppError("Thông tin đã thay đổi. Vui lòng tải lại danh sách.", 409);
                throw error;
            }
        },
    };
};
export default createTeacherEnrollmentService();
