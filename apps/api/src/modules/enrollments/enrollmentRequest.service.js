import { prisma } from "../../config/database.js";
import AppError from "../../utils/appError.js";
import {
    emitNotification,
    emitEnrollmentRequestChanged,
} from "../notifications/notification.events.js";
import { formatDateVN } from "../notifications/notification.helpers.js";

// Add months in Vietnam time and clamp the day to the target month (Jan 31 + one month = Feb 28/29).
export const addEnrollmentMonths = (date, months) => {
    const offset = 7 * 60 * 60 * 1000;
    const result = new Date(new Date(date).getTime() + offset);
    const day = result.getUTCDate();
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + months);
    const lastDay = new Date(
        Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
    ).getUTCDate();
    result.setUTCDate(Math.min(day, lastDay));
    return new Date(result.getTime() - offset);
};

const include = {
    course: { select: { id: true, title: true, durationMonths: true, isDelete: true } },
    student: { select: { id: true, name: true, studentCode: true, avatar: true } },
};

// Database injection keeps the transactional workflow testable without a live DB.
export const createEnrollmentRequestService = (db = prisma, emit = emitNotification) => ({
    async getStatus({ courseId, studentId }) {
        const [request, enrollment] = await Promise.all([
            db.enrollmentRequest.findUnique({
                where: { studentId_courseId: { studentId, courseId } },
            }),
            db.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } }),
        ]);
        return { request, enrollment };
    },

    async list({ userId, role, courseId }) {
        return db.enrollmentRequest.findMany({
            where:
                role === "TEACHER"
                    ? {
                          course: { teacherId: userId, isDelete: false },
                          status: { not: "CANCELLED" },
                          ...(courseId ? { courseId } : {}),
                      }
                    : { studentId: userId, course: { isDelete: false } },
            include,
            orderBy: { updatedAt: "desc" },
        });
    },

    async submit({ courseId, studentId, type }) {
        if (!["ENROLL", "RENEW"].includes(type))
            throw new AppError("Loại yêu cầu không hợp lệ.", 400);
        // Chỉ giáo viên gia hạn; học sinh chỉ gửi yêu cầu đăng ký.
        if (type === "RENEW")
            throw new AppError("Giáo viên sẽ gia hạn khóa học cho bạn. Vui lòng liên hệ giáo viên.", 400);
        try {
            const result = await db.$transaction(async (tx) => {
                const course = await tx.course.findUnique({ where: { id: courseId } });
                if (!course || course.isDelete) throw new AppError("Không tìm thấy khóa học.", 404);
                if (!course.status) throw new AppError("Khóa học đang tạm đóng.", 403);
                const key = { studentId_courseId: { studentId, courseId } };
                const existing = await tx.enrollmentRequest.findUnique({ where: key });
                if (existing?.status === "PENDING")
                    throw new AppError("Bạn đã có yêu cầu đang chờ giáo viên duyệt.", 409);
                const enrollment = await tx.enrollment.findUnique({ where: key });
                if (enrollment)
                    throw new AppError("Bạn đã đăng ký khóa học.", 409);
                const months = course.durationMonths;
                if (!Number.isInteger(months) || months < 0)
                    throw new AppError("Thời hạn khóa học không hợp lệ.", 400);
                const request = await tx.enrollmentRequest.upsert({
                    where: key,
                    create: { studentId, courseId, type, durationMonths: months },
                    update: {
                        type,
                        durationMonths: months,
                        status: "PENDING",
                        reviewedAt: null,
                        createdAt: new Date(),
                    },
                });
                const notification = await tx.notification.create({
                    data: {
                        recipientId: course.teacherId,
                        type: "ENROLLMENT_REQUEST",
                        title: "Yêu cầu đăng ký khóa học",
                        body: `Có học sinh yêu cầu đăng ký khóa "${course.title}".`,
                        data: { courseId, requestId: request.id },
                        dedupeKey: `request:${request.id}:${request.updatedAt.toISOString()}`,
                    },
                });
                return { request, notification };
            });
            emit(result.notification.recipientId, result.notification);
            return result.request;
        } catch (error) {
            if (["P2002", "P2034"].includes(error.code))
                throw new AppError("Yêu cầu đang được xử lý. Vui lòng tải lại.", 409);
            throw error;
        }
    },

    async cancel({ requestId, studentId, updatedAt }) {
        if (!updatedAt || Number.isNaN(new Date(updatedAt).getTime()))
            throw new AppError("Vui lòng tải lại yêu cầu trước khi huỷ.", 400);
        try {
            const result = await db.$transaction(async (tx) => {
                const request = await tx.enrollmentRequest.findUnique({
                    where: { id: requestId },
                    include: { course: { select: { teacherId: true } } },
                });
                if (!request) throw new AppError("Không tìm thấy yêu cầu.", 404);
                if (request.studentId !== studentId)
                    throw new AppError("Bạn không có quyền huỷ yêu cầu này.", 403);
                // Claim the same pending version as teacher approval. Only one action may win.
                const changed = await tx.enrollmentRequest.updateMany({
                    where: {
                        id: requestId,
                        studentId,
                        status: "PENDING",
                        updatedAt: new Date(updatedAt),
                    },
                    data: { status: "CANCELLED" },
                });
                if (!changed.count)
                    throw new AppError(
                        "Chỉ có thể huỷ yêu cầu đang chờ duyệt. Vui lòng tải lại.",
                        409,
                    );
                await tx.notification.deleteMany({
                    where: {
                        dedupeKey: `request:${requestId}:${request.updatedAt.toISOString()}`,
                    },
                });
                return {
                    request: await tx.enrollmentRequest.findUnique({ where: { id: requestId } }),
                    teacherId: request.course.teacherId,
                };
            });
            emitEnrollmentRequestChanged(result.teacherId, result.request);
            return result.request;
        } catch (error) {
            if (error.code === "P2034")
                throw new AppError(
                    "Yêu cầu đã thay đổi hoặc đã được xử lý. Vui lòng tải lại.",
                    409,
                );
            throw error;
        }
    },

    async review({ requestId, teacherId, decision, updatedAt, durationMonths }) {
        if (!["APPROVED", "REJECTED"].includes(decision))
            throw new AppError("Quyết định không hợp lệ.", 400);
        if (!updatedAt || Number.isNaN(new Date(updatedAt).getTime()))
            throw new AppError("Vui lòng tải lại yêu cầu trước khi duyệt.", 400);
        try {
            const result = await db.$transaction(async (tx) => {
                const request = await tx.enrollmentRequest.findUnique({
                    where: { id: requestId },
                    include: { course: true },
                });
                if (!request || request.course.isDelete)
                    throw new AppError("Không tìm thấy yêu cầu.", 404);
                if (request.course.teacherId !== teacherId)
                    throw new AppError("Bạn không có quyền duyệt yêu cầu này.", 403);
                const months = durationMonths === undefined ? request.durationMonths : durationMonths;
                if (
                    decision === "APPROVED" &&
                    (!Number.isSafeInteger(months) || months > 2147483647 || months < (request.type === "RENEW" ? 1 : 0))
                )
                    throw new AppError("Số tháng không hợp lệ. Vui lòng chọn số tháng nguyên hợp lệ.", 400);
                const now = new Date();
                const reviewedData = {
                    status: decision,
                    reviewedAt: now,
                    ...(decision === "APPROVED" ? { durationMonths: months } : {}),
                };
                const claimed = await tx.enrollmentRequest.updateMany({
                    where: { id: requestId, status: "PENDING", updatedAt: new Date(updatedAt) },
                    data: reviewedData,
                });
                if (!claimed.count)
                    throw new AppError(
                        "Yêu cầu đã thay đổi hoặc đã được xử lý. Vui lòng tải lại.",
                        409,
                    );
                let enrollment;
                if (decision === "APPROVED") {
                    const key = {
                        studentId_courseId: {
                            studentId: request.studentId,
                            courseId: request.courseId,
                        },
                    };
                    const current = await tx.enrollment.findUnique({ where: key });
                    const base = request.type === "RENEW" && current?.expiresAt > now
                        ? current.expiresAt
                        : now;
                    const expiresAt = months === 0
                        ? new Date("9999-12-31T23:59:59.999Z")
                        : addEnrollmentMonths(base, months);
                    if (!Number.isFinite(expiresAt.getTime()) || (months > 0 && expiresAt.getUTCFullYear() >= 9999))
                        throw new AppError("Số tháng quá lớn. Vui lòng chọn thời hạn ngắn hơn.", 400);
                    if (request.type === "ENROLL") {
                        if (current)
                            throw new AppError("Học sinh đã được ghi danh. Vui lòng tải lại.", 409);
                        enrollment = await tx.enrollment.create({
                            data: {
                                studentId: request.studentId,
                                courseId: request.courseId,
                                enrolledAt: now,
                                expiresAt,
                            },
                        });
                    } else {
                        if (!current) throw new AppError("Học sinh không còn trong khóa học.", 409);
                        enrollment = await tx.enrollment.update({
                            where: { id: current.id },
                            data: { expiresAt },
                        });
                    }
                }
                const action = request.type === "RENEW" ? "gia hạn" : "đăng ký";
                const expiryMessage = !enrollment
                    ? ""
                    : enrollment.expiresAt.getUTCFullYear() >= 9999
                      ? " Không giới hạn thời gian học."
                      : ` Thời hạn đến ${formatDateVN(enrollment.expiresAt)}.`;
                const notification = await tx.notification.create({
                    data: {
                        recipientId: request.studentId,
                        type: decision === "APPROVED" ? "REQUEST_APPROVED" : "REQUEST_REJECTED",
                        title:
                            decision === "APPROVED"
                                ? `Yêu cầu ${action} đã được duyệt`
                                : `Yêu cầu ${action} bị từ chối`,
                        body: `Giáo viên đã ${decision === "APPROVED" ? "đồng ý" : "từ chối"} yêu cầu ${action} khóa "${request.course.title}".${expiryMessage}`,
                        data: {
                            courseId: request.courseId,
                            requestId,
                            ...(enrollment ? { expiresAt: enrollment.expiresAt } : {}),
                        },
                        dedupeKey: `review:${requestId}:${request.updatedAt.toISOString()}`,
                    },
                });
                await tx.notification.updateMany({
                    where: {
                        recipientId: teacherId,
                        dedupeKey: `request:${requestId}:${request.updatedAt.toISOString()}`,
                    },
                    data: { isRead: true, readAt: now },
                });
                return {
                    request: { ...request, ...reviewedData },
                    enrollment,
                    notification,
                };
            });
            emit(result.notification.recipientId, result.notification);
            return { request: result.request, enrollment: result.enrollment };
        } catch (error) {
            if (["P2002", "P2034"].includes(error.code))
                throw new AppError("Yêu cầu đã được xử lý. Vui lòng tải lại.", 409);
            throw error;
        }
    },
});

export default createEnrollmentRequestService();
