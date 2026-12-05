import test from "node:test";
import assert from "node:assert/strict";
import {
    addEnrollmentMonths,
    createEnrollmentRequestService,
} from "../src/modules/enrollments/enrollmentRequest.service.js";

// A transaction works on a private copy and commits only after all writes succeed.
const setup = ({
    enrollment = null,
    request = null,
    course = {},
    notificationFails = false,
    notifications = [],
} = {}) => {
    let state = {
        course: {
            id: "course",
            teacherId: "teacher",
            title: "Tiếng Lào",
            status: true,
            isDelete: false,
            price: 299,
            durationMonths: 3,
            ...course,
        },
        enrollment,
        request,
        notifications,
    };
    const emitted = [];
    const db = {
        async $transaction(action) {
            const draft = structuredClone(state);
            const result = await action({
                course: { findUnique: async () => draft.course },
                enrollmentRequest: {
                    findUnique: async () =>
                        draft.request && { ...draft.request, course: draft.course },
                    upsert: async ({ create, update }) =>
                        (draft.request = {
                            id: "request",
                            status: "PENDING",
                            ...draft.request,
                            ...(draft.request ? update : create),
                            updatedAt: new Date(),
                        }),
                    updateMany: async ({ where, data }) => {
                        if (
                            draft.request?.status !== where.status ||
                            +draft.request.updatedAt !== +where.updatedAt
                        )
                            return { count: 0 };
                        Object.assign(draft.request, data);
                        return { count: 1 };
                    },
                },
                enrollment: {
                    findUnique: async () => draft.enrollment,
                    create: async ({ data }) => (draft.enrollment = { id: "enrollment", ...data }),
                    update: async ({ data }) => Object.assign(draft.enrollment, data),
                },
                notification: {
                    create: async ({ data }) => {
                        if (notificationFails) throw new Error("notification unavailable");
                        const notification = {
                            id: `notification-${draft.notifications.length}`,
                            ...data,
                        };
                        draft.notifications.push(notification);
                        return notification;
                    },
                    updateMany: async () => ({ count: 1 }),
                    deleteMany: async ({ where }) => {
                        const before = draft.notifications.length;
                        draft.notifications = draft.notifications.filter(
                            (item) => item.dedupeKey !== where.dedupeKey,
                        );
                        return { count: before - draft.notifications.length };
                    },
                },
            });
            state = draft;
            return result;
        },
    };
    return {
        service: createEnrollmentRequestService(db, (...args) => emitted.push(args)),
        state: () => state,
        emitted,
    };
};

const pending = (overrides = {}) => ({
    id: "request",
    courseId: "course",
    studentId: "student",
    type: "ENROLL",
    status: "PENDING",
    durationMonths: 3,
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
});
const review = (service, request, overrides = {}) =>
    service.review({
        requestId: request.id,
        teacherId: "teacher",
        decision: "APPROVED",
        updatedAt: request.updatedAt,
        ...overrides,
    });
const submit = (service, overrides = {}) =>
    service.submit({ courseId: "course", studentId: "student", type: "ENROLL", ...overrides });
const cancel = (service, request, overrides = {}) =>
    service.cancel({
        requestId: request.id,
        studentId: "student",
        updatedAt: request.updatedAt,
        ...overrides,
    });

test("student may cancel a pending registration and register again", async () => {
    const request = pending();
    const fixture = setup({ request });
    const result = await cancel(fixture.service, request);
    assert.equal(result.status, "CANCELLED");
    assert.equal(fixture.state().enrollment, null);
    assert.equal(fixture.state().request.reviewedAt, undefined);
    await assert.rejects(review(fixture.service, request), { statusCode: 409 });
    await assert.rejects(cancel(fixture.service, request), { statusCode: 409 });
    const next = await submit(fixture.service);
    assert.equal(next.status, "PENDING");
    await assert.rejects(cancel(fixture.service, request), { statusCode: 409 });
});

test("cancelling a renewal preserves the existing enrollment and expiry", async () => {
    const request = pending({ type: "RENEW" });
    const enrollment = { id: "enrollment", expiresAt: new Date("2030-01-01") };
    const fixture = setup({ request, enrollment });
    await cancel(fixture.service, request);
    assert.deepEqual(fixture.state().enrollment, enrollment);
    await assert.rejects(review(fixture.service, request), { statusCode: 409 });
});

test("cancellation removes the teacher notification for that request only", async () => {
    const request = pending();
    const fixture = setup({
        request,
        notifications: [
            {
                id: "cancelled",
                dedupeKey: `request:${request.id}:${request.updatedAt.toISOString()}`,
            },
            { id: "other", dedupeKey: "request:another-request" },
        ],
    });
    await cancel(fixture.service, request);
    assert.deepEqual(
        fixture.state().notifications.map((item) => item.id),
        ["other"],
    );
});

test("students cannot cancel another student's request or an outdated version", async () => {
    const request = pending();
    const fixture = setup({ request });
    await assert.rejects(cancel(fixture.service, request, { studentId: "other-student" }), {
        statusCode: 403,
    });
    await assert.rejects(cancel(fixture.service, request, { updatedAt: "2025-01-01" }), {
        statusCode: 409,
    });
    await assert.rejects(cancel(fixture.service, request, { updatedAt: undefined }), {
        statusCode: 400,
    });
    assert.equal(fixture.state().request.status, "PENDING");
    await assert.rejects(cancel(setup().service, request), { statusCode: 404 });
});

test("cancellation cannot undo an approval or rejection", async () => {
    for (const status of ["APPROVED", "REJECTED"]) {
        const request = pending({ status });
        const fixture = setup({ request });
        await assert.rejects(cancel(fixture.service, request), { statusCode: 409 });
        assert.equal(fixture.state().request.status, status);
    }
});

for (const price of [0, 299]) {
    test(`registration (${price}): pending request grants no enrollment and notifies teacher`, async () => {
        const fixture = setup({ course: { price } });
        const request = await submit(fixture.service);
        assert.equal(request.status, "PENDING");
        assert.equal(request.durationMonths, 3);
        assert.equal(fixture.state().enrollment, null);
        assert.equal(fixture.state().notifications[0].recipientId, "teacher");
        assert.equal(fixture.emitted.length, 1);
        await assert.rejects(submit(fixture.service), { statusCode: 409 });
    });
}

test("closed/deleted course rejects new requests", async () => {
    await assert.rejects(submit(setup({ course: { status: false } }).service), { statusCode: 403 });
    await assert.rejects(submit(setup({ course: { isDelete: true } }).service), {
        statusCode: 404,
    });
});

test("students cannot send renewal requests themselves", async () => {
    const { service } = setup();
    await assert.rejects(submit(service, { type: "RENEW" }), { statusCode: 400 });
    await assert.rejects(submit(service, { type: "OTHER" }), { statusCode: 400 });
});

test("enrolled students cannot enroll again or ask for renewal", async () => {
    const expiresAt = new Date("2025-01-01");
    const fixture = setup({ enrollment: { id: "enrollment", expiresAt } });
    await assert.rejects(submit(fixture.service), { statusCode: 409 });
    await assert.rejects(submit(fixture.service, { type: "RENEW" }), { statusCode: 400 });
    assert.equal(+fixture.state().enrollment.expiresAt, +expiresAt);
});

test("approval starts duration at approval time and cannot be repeated", async () => {
    const request = pending();
    const fixture = setup({ request });
    const before = Date.now();
    const result = await review(fixture.service, request);
    assert.ok(+result.enrollment.enrolledAt >= before);
    assert.ok(+result.enrollment.enrolledAt <= Date.now());
    assert.equal(+result.enrollment.expiresAt, +addEnrollmentMonths(result.request.reviewedAt, 3));
    assert.equal(fixture.state().notifications[0].type, "REQUEST_APPROVED");
    assert.equal(fixture.state().notifications[0].recipientId, "student");
    await assert.rejects(review(fixture.service, request), { statusCode: 409 });
    assert.equal(fixture.state().notifications.length, 1);
});

test("only the owning teacher may review; stale views cannot review resubmitted requests", async () => {
    const request = pending();
    const fixture = setup({ request });
    await assert.rejects(review(fixture.service, request, { teacherId: "other-teacher" }), {
        statusCode: 403,
    });
    await assert.rejects(review(fixture.service, request, { updatedAt: "2025-01-01" }), {
        statusCode: 409,
    });
    await assert.rejects(review(fixture.service, request, { decision: "OTHER" }), {
        statusCode: 400,
    });
    assert.equal(fixture.state().enrollment, null);
});

test("teacher can replace the requested duration when approving registration", async () => {
    for (const durationMonths of [1, 7, 24]) {
        const request = pending();
        const fixture = setup({ request });
        const result = await review(fixture.service, request, { durationMonths });
        assert.equal(result.request.durationMonths, durationMonths);
        assert.equal(fixture.state().request.durationMonths, durationMonths);
        assert.equal(fixture.state().course.durationMonths, 3);
        assert.equal(+result.enrollment.expiresAt, +addEnrollmentMonths(result.request.reviewedAt, durationMonths));
        assert.equal(+fixture.state().notifications[0].data.expiresAt, +result.enrollment.expiresAt);
    }
});

test("invalid approval durations do not process the request or grant access", async () => {
    for (const durationMonths of [-1, 1.5, "6", null, NaN, Infinity, 2147483647, 2147483648, Number.MAX_SAFE_INTEGER]) {
        const request = pending();
        const fixture = setup({ request });
        await assert.rejects(review(fixture.service, request, { durationMonths }), { statusCode: 400 });
        assert.equal(fixture.state().request.status, "PENDING");
        assert.equal(fixture.state().request.durationMonths, 3);
        assert.equal(fixture.state().enrollment, null);
        assert.equal(fixture.state().notifications.length, 0);
    }
});

test("custom approval still checks ownership and request version", async () => {
    const request = pending();
    const fixture = setup({ request });
    await assert.rejects(review(fixture.service, request, { durationMonths: 7, teacherId: "other" }), { statusCode: 403 });
    await assert.rejects(review(fixture.service, request, { durationMonths: 7, updatedAt: "2025-01-01" }), { statusCode: 409 });
    assert.equal(fixture.state().request.durationMonths, 3);
    assert.equal(fixture.state().enrollment, null);
});

test("rejection ignores an optional duration and preserves the original request", async () => {
    const request = pending();
    const fixture = setup({ request });
    const result = await review(fixture.service, request, { decision: "REJECTED", durationMonths: 7 });
    assert.equal(result.request.durationMonths, 3);
    assert.equal(fixture.state().request.durationMonths, 3);
    assert.equal(fixture.state().enrollment, null);
});

test("teacher can set a finite duration for an unlimited registration", async () => {
    const request = pending({ durationMonths: 0 });
    const fixture = setup({ request });
    const result = await review(fixture.service, request, { durationMonths: 7 });
    assert.equal(+result.enrollment.expiresAt, +addEnrollmentMonths(result.request.reviewedAt, 7));
    assert.equal(result.request.durationMonths, 7);
});

test("renewal approval uses the teacher's chosen duration", async () => {
    for (const expiresAt of [new Date("2030-01-31T08:00:00Z"), new Date("2020-01-01")]) {
        const request = pending({ type: "RENEW" });
        const fixture = setup({ request, enrollment: { id: "enrollment", expiresAt } });
        await assert.rejects(review(fixture.service, request, { durationMonths: 0 }), { statusCode: 400 });
        const result = await review(fixture.service, request, { durationMonths: 7 });
        const base = expiresAt > result.request.reviewedAt ? expiresAt : result.request.reviewedAt;
        assert.equal(+result.enrollment.expiresAt, +addEnrollmentMonths(base, 7));
        assert.equal(result.request.durationMonths, 7);
    }
});

test("rejection preserves access/expiry and notifies student; resubmission is allowed", async () => {
    const request = pending();
    const fixture = setup({ request });
    await review(fixture.service, request, { decision: "REJECTED" });
    assert.equal(fixture.state().enrollment, null);
    assert.equal(fixture.state().notifications[0].type, "REQUEST_REJECTED");
    const next = await submit(fixture.service);
    assert.equal(next.status, "PENDING");
    assert.equal(next.reviewedAt, null);
    await assert.rejects(review(fixture.service, request), { statusCode: 409 });
});

test("renewal approval extends an active expiry; expired enrollment starts from approval", async () => {
    for (const expiresAt of [new Date("2030-01-31T08:00:00Z"), new Date("2020-01-01")]) {
        const request = pending({ type: "RENEW", durationMonths: 1 });
        const fixture = setup({ request, enrollment: { id: "enrollment", expiresAt } });
        const result = await review(fixture.service, request);
        const base = expiresAt > result.request.reviewedAt ? expiresAt : result.request.reviewedAt;
        assert.equal(+result.enrollment.expiresAt, +addEnrollmentMonths(base, 1));
    }
});

test("notification failure rolls back approval and enrollment together", async () => {
    const request = pending();
    const fixture = setup({ request, notificationFails: true });
    await assert.rejects(review(fixture.service, request, { durationMonths: 7 }), /notification unavailable/);
    assert.equal(fixture.state().request.status, "PENDING");
    assert.equal(fixture.state().request.durationMonths, 3);
    assert.equal(fixture.state().enrollment, null);
    assert.equal(fixture.emitted.length, 0);
});

test("unlimited courses still need approval and do not offer renewal", async () => {
    const request = pending({ durationMonths: 0 });
    const fixture = setup({ request });
    const result = await review(fixture.service, request);
    assert.equal(result.enrollment.expiresAt.getUTCFullYear(), 9999);
    assert.match(fixture.state().notifications[0].body, /Không giới hạn/);
    await assert.rejects(submit(fixture.service, { type: "RENEW" }), {
        statusCode: 400,
    });
});

test("end-of-month and leap-year durations do not overflow into another month", () => {
    assert.equal(
        addEnrollmentMonths(new Date("2026-01-31T12:00:00Z"), 1).toISOString(),
        "2026-02-28T12:00:00.000Z",
    );
    assert.equal(
        addEnrollmentMonths(new Date("2028-01-31T12:00:00Z"), 1).toISOString(),
        "2028-02-29T12:00:00.000Z",
    );
    assert.equal(
        addEnrollmentMonths(new Date("2026-02-28T20:00:00Z"), 1).toISOString(),
        "2026-03-31T20:00:00.000Z",
    );
});
