import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTeacherEnrollmentService } from '../src/modules/enrollments/teacherEnrollment.service.js';
const courseId = '111111111111111111111111';
const studentId = '222222222222222222222222';
const setup = (options = {}) => {
    const course = { teacherId: 'teacher', title: 'Tiếng Lào cơ bản', durationMonths: 3, isDelete: false, ...options.course };
    let data;
    let search;
    let enrollmentSearch;
    let inTransaction = false;
    const emitted = [];
    const tx = {
        course: { findUnique: async () => course },
        user: {
            findUnique: async () => options.student || { id: studentId, role: 'STUDENT', isDelete: false },
            findMany: async (args) => { search = args; return options.students || []; },
        },
        enrollment: {
            findMany: async (args) => { enrollmentSearch = args; return options.enrollments || []; },
            findUnique: async () => options.existing || null,
            create: async (args) => { data = args.data; return { id: 'enrollment', ...data }; },
        },
        enrollmentRequest: { updateMany: async () => ({ count: 0 }) },
        notification: {
            create: async ({ data }) => {
                assert.equal(inTransaction, true);
                if (options.notificationError) throw options.notificationError;
                return { id: 'notification', ...data };
            },
        },
    };
    const db = {
        ...tx,
        $transaction: async (action) => {
            inTransaction = true;
            try { return await action(tx); }
            finally { inTransaction = false; }
        },
    };
    const service = createTeacherEnrollmentService(db, (recipientId, notification) => {
        assert.equal(inTransaction, false);
        emitted.push({ recipientId, notification });
    }, options.grantGifts ?? (async () => 0));
    return { service, data: () => data, search: () => search, enrollmentSearch: () => enrollmentSearch, emitted };
};
const input = { courseId, teacherId: 'teacher', studentId, durationMonths: 3 };
test('only the course owner can search or add students', async () => {
    const { service } = setup();
    await assert.rejects(service.search({ ...input, teacherId: 'other', query: 'HS' }), { statusCode: 403 });
    await assert.rejects(service.add({ ...input, teacherId: 'other' }), { statusCode: 403 });
});
test('search prefers exact codes before the limit and keeps name search accent-insensitive', async () => {
    const students = Array.from({ length: 24 }, (_, index) => ({ id: String(index), name: 'Trần Bình', studentCode: `HS01-${index}` }));
    students.push({ id: studentId, name: 'Đỗ Nguyễn', studentCode: 'HS01' });
    const { service, search } = setup({ students });
    const results = await service.search({ ...input, query: ' hs01 ' });
    assert.equal(results.length, 20);
    assert.equal(results[0].id, studentId);
    assert.equal((await service.search({ ...input, query: 'DO NGUYEN' }))[0].id, studentId);
    assert.equal((await service.search({ ...input, query: 'nguye\u0302\u0303n' }))[0].id, studentId);
    await service.search({ ...input, query: ' HS01 ' });
    assert.equal(search().where.role, 'STUDENT');
    assert.equal(search().where.isDelete, false);
    assert.deepEqual(search().orderBy, [{ createdAt: 'desc' }, { id: 'desc' }]);
    assert.equal(search().select.createdAt, true);
    assert.equal(search().select.password, undefined);
    assert.equal(search().select.email, undefined);
    await assert.rejects(service.search({ ...input, query: 'H' }), { statusCode: 400 });
    await assert.rejects(service.search({ ...input, query: ['HS01'] }), { statusCode: 400 });
});
test('blank and filtered results place new students before enrollments, newest first within each group', async () => {
    const students = [
        { id: 'expired', name: 'Nguyễn B', studentCode: 'HS02', createdAt: new Date('2026-12-10') },
        { id: 'newer', name: 'Nguyễn D', studentCode: 'HS04', createdAt: new Date('2026-12-09') },
        { id: 'active', name: 'Nguyễn A', studentCode: 'HS01', createdAt: new Date('2026-12-08') },
        { id: 'older', name: 'Nguyễn C', studentCode: 'HS03', createdAt: new Date('2026-12-07') },
    ];
    const { service, enrollmentSearch } = setup({ students, enrollments: [
        { studentId: 'active', expiresAt: new Date(Date.now() + 86400000) },
        { studentId: 'expired', expiresAt: new Date(Date.now() - 86400000) },
    ] });
    const expected = [['newer', null], ['older', null], ['expired', 'EXPIRED'], ['active', 'ACTIVE']];
    const statuses = (rows) => rows.map(({ id, enrollmentStatus }) => [id, enrollmentStatus]);
    assert.deepEqual(statuses(await service.search(input)), expected);
    assert.deepEqual(enrollmentSearch().where, { courseId });
    assert.deepEqual(statuses(await service.search({ ...input, query: 'NGUYEN' })), expected);
    assert.deepEqual(enrollmentSearch().where, { courseId, studentId: { in: students.map((row) => row.id) } });
});
test('filtered results group enrollments before limiting results and keep an enrolled exact-code match visible', async () => {
    const students = [
        { id: studentId, name: 'Đỗ Nguyễn', studentCode: 'HS01' },
        ...Array.from({ length: 24 }, (_, index) => ({ id: String(index), name: 'Trần Bình', studentCode: `HS01-${index}` })),
    ];
    const { service } = setup({ students, enrollments: [
        { studentId, expiresAt: new Date(Date.now() + 86400000) },
    ] });
    const results = await service.search({ ...input, query: 'hs01' });
    assert.deepEqual(results.map((row) => row.id), [...students.slice(1, 20).map(({ id }) => id), studentId]);
    assert.equal(results.at(-1).enrollmentStatus, 'ACTIVE');
});
test('blank searches return all non-deleted student accounts for the course owner', async () => {
    const { service, search } = setup();
    for (const query of [undefined, '', '  ']) {
        await service.search({ ...input, query });
        assert.deepEqual(search().where, { role: 'STUDENT', isDelete: false });
        assert.equal(search().take, undefined);
    }
    await assert.rejects(service.search({ ...input, teacherId: 'other' }), { statusCode: 403 });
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
test('direct enrollment stores and emits the course notification once the transaction finishes', async () => {
    const { service, emitted } = setup();
    const enrollment = await service.add(input);
    assert.equal(emitted.length, 1);
    const [{ recipientId, notification }] = emitted;
    assert.equal(recipientId, input.studentId);
    assert.equal(notification.type, 'COURSE_ENROLLED');
    assert.match(notification.body, /Tiếng Lào cơ bản.*\d{2}\/\d{2}\/\d{4}/);
    assert.deepEqual(notification.data, { courseId, enrollmentId: enrollment.id, expiresAt: enrollment.expiresAt.toISOString() });
    assert.equal(notification.dedupeKey, `enrolled:${enrollment.id}`);

    const notificationError = new Error('notification write failed');
    const failed = setup({ notificationError });
    await assert.rejects(failed.service.add(input), notificationError);
    assert.deepEqual(failed.emitted, []);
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
