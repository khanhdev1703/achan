import { prisma } from "../../config/database.js";
import AppError from "../../utils/appError.js";
import { addEnrollmentMonths } from "./enrollmentRequest.service.js";

const studentSelect = { id: true, name: true, studentCode: true, avatar: true };
const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

export const createTeacherEnrollmentService = (db = prisma) => {
    const ownedCourse = async (client, courseId, teacherId) => {
        if (!validId(courseId)) throw new AppError("Mã khóa học không hợp lệ.", 400);
        const course = await client.course.findUnique({ where: { id: courseId } });
        if (!course || course.isDelete) throw new AppError("Không tìm thấy khóa học.", 404);
        if (course.teacherId !== teacherId) throw new AppError("Bạn không có quyền quản lý khóa học này.", 403);
        return course;
    };
    return {
        async search({ courseId, teacherId, query }) {
            await ownedCourse(db, courseId, teacherId);
            if (typeof query !== "string" || query.trim().length < 2)
                throw new AppError("Nhập ít nhất 2 ký tự tên hoặc mã học sinh.", 400);
            const keyword = query.trim().slice(0, 100);
            return db.user.findMany({
                where: { role: "STUDENT", isDelete: false, OR: [
                    { name: { contains: keyword, mode: "insensitive" } },
                    { studentCode: { contains: keyword, mode: "insensitive" } },
                ] },
                select: studentSelect, take: 20, orderBy: { name: "asc" },
            });
        },
        async add({ courseId, teacherId, studentId, durationMonths }) {
            if (!validId(studentId)) throw new AppError("Mã học sinh không hợp lệ.", 400);
            try {
                return await db.$transaction(async (tx) => {
                    await ownedCourse(tx, courseId, teacherId);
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
                    return enrollment;
                });
            } catch (error) {
                if (["P2002", "P2034"].includes(error.code)) throw new AppError("Thông tin đã thay đổi. Vui lòng tải lại danh sách.", 409);
                throw error;
            }
        },
    };
};
export default createTeacherEnrollmentService();
