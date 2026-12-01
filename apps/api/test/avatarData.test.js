import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/config/database.js";
import courseService from "../src/modules/courses/course.service.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import enrollmentService from "../src/modules/enrollments/enrollment.service.js";
import enrollmentRepository from "../src/modules/enrollments/enrollment.repository.js";
import userRepository from "../src/modules/users/user.repository.js";
import { createEnrollmentRequestService } from "../src/modules/enrollments/enrollmentRequest.service.js";

const account = { id: "student", name: "Học sinh", role: "STUDENT", email: "student@example.test", studentCode: "HS0001", avatar: "/images/avatars/fox.webp", password: "private" };
const pick = (record, select) => Object.fromEntries(Object.keys(select).filter(key => select[key]).map(key => [key, record[key]]));
const stubMethod = (t, object, key, method) => {
    const original = object[key];
    object[key] = method;
    t.after(() => { object[key] = original; });
};

test("published course responses retain the teacher avatar and omit private fields", async (t) => {
    stubMethod(t, prisma.course, "findMany", async ({ include }) => [{ id: "course", lessons: [], teacher: pick(account, include.teacher.select) }]);
    stubMethod(t, prisma.course, "findFirst", async ({ include }) => ({ id: "course", lessons: [], teacher: pick(account, include.teacher.select) }));
    const [course] = await courseService.searchPublishedCourses();
    const detail = await courseService.getCourseDetails("course");
    for (const response of [course, detail]) {
        assert.equal(response.teacher.avatar, account.avatar);
        assert.equal(response.teacher.password, undefined);
    }
});

test("course enrollment list returns the student avatar without credentials", async (t) => {
    t.mock.method(courseRepository, "findById", async () => ({ teacherId: "teacher" }));
    stubMethod(t, prisma.enrollment, "findMany", async ({ include }) => [{ student: pick(account, include.student.select) }]);
    const [enrollment] = await enrollmentService.getEnrollmentsByCourse({ courseId: "course", teacherId: "teacher" });
    assert.equal(enrollment.student.avatar, account.avatar);
    assert.equal(enrollment.student.password, undefined);
});

test("student lookup used when adding an enrollment retains the avatar", async (t) => {
    t.mock.method(courseRepository, "findById", async () => ({ teacherId: "teacher", durationMonths: 3 }));
    t.mock.method(userRepository, "findByCode", async () => account);
    t.mock.method(enrollmentRepository, "findByStudentAndCourse", async () => null);
    const result = await enrollmentService.checkEnrollment({ courseId: "course", teacherId: "teacher", studentCode: account.studentCode });
    assert.equal(result.student.avatar, account.avatar);
    assert.equal(result.student.password, undefined);
});

test("teacher request list returns student avatars without credentials", async () => {
    const service = createEnrollmentRequestService({ enrollmentRequest: {
        findMany: async ({ include }) => [{ student: pick(account, include.student.select) }],
    } });
    const [request] = await service.list({ userId: "teacher", role: "TEACHER" });
    assert.equal(request.student.avatar, account.avatar);
    assert.equal(request.student.password, undefined);
});
