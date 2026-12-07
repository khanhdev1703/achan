import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTeacherEnrollmentService } from '../src/modules/enrollments/teacherEnrollment.service.js';
const courseId = '111111111111111111111111';
const studentId = '222222222222222222222222';
const setup = (options = {}) => {
    const course = { teacherId: 'teacher', durationMonths: 3, isDelete: false, ...options.course };
    let data;
    let search;
    const tx = {
        course: { findUnique: async () => course },
        user: {
            findUnique: async () => options.student || { id: studentId, role: 'STUDENT', isDelete: false },
            findMany: async (args) => { search = args; return []; },
        },
        enrollment: {
            findUnique: async () => options.existing || null,
            create: async (args) => { data = args.data; return { id: 'enrollment', ...data }; },
        },
        enrollmentRequest: { updateMany: async () => ({ count: 0 }) },
    };
    return { service: createTeacherEnrollmentService({ ...tx, $transaction: async (action) => action(tx) }), data: () => data, search: () => search };
};
const input = { courseId, teacherId: 'teacher', studentId, durationMonths: 3 };
test('only the course owner can search or add students', async () => {
    const { service } = setup();
    await assert.rejects(service.search({ ...input, teacherId: 'other', query: 'HS' }), { statusCode: 403 });
    await assert.rejects(service.add({ ...input, teacherId: 'other' }), { statusCode: 403 });
});
test('search supports name and code, returns only student identity fields with a limit', async () => {
    const { service, search } = setup();
    await service.search({ ...input, query: ' HS01 ' });
    assert.equal(search().where.role, 'STUDENT');
    assert.equal(search().where.isDelete, false);
    assert.equal(search().where.OR[1].studentCode.contains, 'HS01');
    assert.equal(search().take, 20);
    assert.equal(search().select.password, undefined);
    assert.equal(search().select.email, undefined);
    await assert.rejects(service.search({ ...input, query: '' }), { statusCode: 400 });
});
test('teacher grants access for the selected months rather than the course default', async () => {
    for (const months of [1, 3, 12]) {
        const { service, data } = setup({ course: { durationMonths: 6 } });
        await service.add({ ...input, durationMonths: months });
        assert.equal(data().studentId, studentId);
        assert.equal(data().courseId, courseId);
        assert.ok(data().expiresAt > data().enrolledAt);
        assert.ok(data().expiresAt - data().enrolledAt <= (months * 31 + 1) * 86400000);
        assert.ok(data().expiresAt - data().enrolledAt >= months * 28 * 86400000);
    }
});
test('reject duplicate enrollment, deleted student, non-student and deleted course', async () => {
    for (const [options, statusCode] of [
        [{ existing: { id: 'existing' } }, 409],
        [{ student: { role: 'TEACHER' } }, 404],
        [{ student: { role: 'STUDENT', isDelete: true } }, 404],
        [{ course: { isDelete: true } }, 404],
    ]) await assert.rejects(setup(options).service.add(input), { statusCode });
    await assert.rejects(setup().service.add({ ...input, studentId: 'bad' }), { statusCode: 400 });
});

test('adding requires an explicit positive whole number of months', async () => {
    for (const durationMonths of [undefined, null, 0, -1, 1.5, '3', Infinity, 2147483648]) {
        await assert.rejects(setup().service.add({ ...input, durationMonths }), { statusCode: 400 });
    }
});
