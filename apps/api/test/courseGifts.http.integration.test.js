import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import jwt from "jsonwebtoken";

const testUri = process.env.ACHAN_GIFT_TEST_URI;
test("course gifts can be managed without losing grants until deleted", {
    skip: !testUri && "Cần ACHAN_GIFT_TEST_URI trỏ đến MongoDB replica set thử nghiệm",
    timeout: 30_000,
}, async (t) => {
    const root = await mkdtemp(path.join(os.tmpdir(), "achan-course-gift-test-"));
    const cwd = process.cwd();
    const database = `achan_gift_test_${randomUUID().replaceAll("-", "")}`;
    const uri = new URL(testUri);
    uri.pathname = `/${database}`;
    const secret = "isolated-course-gift-test-secret";
    process.chdir(root);
    process.env.DATABASE_URL = uri.href;
    process.env.JWT_SECRET = secret;

    let prisma;
    let server;
    t.after(async () => {
        if (server) {
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
        }
        try {
            if (prisma) await prisma.$runCommandRaw({ dropDatabase: 1 });
        } finally {
            await prisma?.$disconnect();
            process.chdir(cwd);
            await rm(root, { recursive: true, force: true });
        }
    });

    const { default: app } = await import("../src/app.js");
    ({ prisma } = await import("../src/config/database.js"));
    const createUser = (tag, role = "STUDENT") => prisma.user.create({
        data: { name: tag, email: `${tag}@example.test`, password: "test", role, studentCode: tag },
    });
    const teacher = await createUser("teacher", "TEACHER");
    const stranger = await createUser("other-teacher", "TEACHER");
    const existing = await createUser("existing");
    const joining = await createUser("joining");
    const future = await createUser("future");
    const outsider = await createUser("outsider");
    const course = await prisma.course.create({ data: { teacherId: teacher.id, title: "Tiếng Lào" } });
    const enrollment = await prisma.enrollment.create({
        data: { courseId: course.id, studentId: existing.id, expiresAt: new Date(Date.now() + 86400000) },
    });

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const gifts = `/course-gifts/courses/${course.id}`;
    const call = (endpoint, user, { method = "GET", body } = {}) => {
        const headers = { Authorization: `Bearer ${jwt.sign({ id: user.id, role: user.role }, secret)}` };
        if (body && !(body instanceof FormData)) {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify(body);
        }
        return fetch(base + endpoint, { headers, method, body });
    };
    const publish = (user, body) => call(`${gifts}/manage`, user, { method: "POST", body });
    const dataOf = async (response, status = 200) => {
        assert.equal(response.status, status, await response.clone().text());
        return (await response.json()).data;
    };
    const received = (student) => call(`${gifts}/received`, student).then((response) => dataOf(response));
    const enroll = (student) => call(`/enrollments/course/${course.id}/students`, teacher, {
        method: "POST", body: { studentId: student.id, durationMonths: 3 },
    });
    const add = (student) => enroll(student).then((response) => dataOf(response));

    const linkForm = (url, publishKey = randomUUID()) => {
        const form = new FormData();
        Object.entries({ name: "Bộ thẻ tiếng Lào", type: "LINK", url, publishKey })
            .forEach(([key, value]) => form.set(key, value));
        return form;
    };
    assert.equal((await publish(stranger, linkForm("https://example.test/gift"))).status, 403);
    assert.equal((await publish(teacher, linkForm("javascript:alert(1)"))).status, 400);
    const key = randomUUID();
    const url = "https://example.test/private-gift";
    const link = await dataOf(await publish(teacher, linkForm(url, key)), 201);
    // Gifts published before management supported deletion have no deletedAt field.
    await prisma.$runCommandRaw({
        update: "CourseGift",
        updates: [{ q: { _id: { $oid: link.id } }, u: { $unset: { deletedAt: "" } } }],
    });
    assert.equal((await dataOf(await publish(teacher, linkForm(url, key)))).id, link.id);
    assert.deepEqual((await received(existing)).gifts, []);

    const form = new FormData();
    const bytes = "%PDF-1.4\n%sample gift";
    form.set("name", "Bài tập có đáp án");
    form.set("type", "FILE");
    form.set("publishKey", randomUUID());
    form.set("includeCurrent", "true");
    form.set("file", new Blob([bytes], { type: "application/pdf" }), "Bài tập.pdf");
    const file = await dataOf(await publish(teacher, form), 201);
    assert.equal((await dataOf(await publish(teacher, form))).id, file.id);
    assert.equal(file.details.filename, "Bài tập.pdf");
    const preview = await dataOf(await call(`${gifts}/preview`, outsider));
    assert.equal(preview.length, 2);
    assert.equal(JSON.stringify(preview).includes(url), false);
    assert.ok(preview.every((gift) => !gift.details && !gift.payload));
    assert.deepEqual((await received(outsider)).gifts, []);
    assert.deepEqual((await received(existing)).gifts.map(({ id }) => id), [file.id]);

    const fileUrl = `/course-gifts/${file.id}/download`;
    assert.equal((await call(fileUrl, outsider)).status, 404);
    const storedGift = await prisma.courseGift.findUnique({ where: { id: file.id } });
    assert.equal((await fetch(`${base.slice(0, -4)}/uploads/course-gifts/${storedGift.payload.key}`)).status, 404);
    const download = await call(fileUrl, existing);
    assert.equal(download.status, 200, await download.clone().text());
    assert.match(download.headers.get("Content-Disposition"), /attachment/);
    assert.equal(await download.text(), bytes);
    assert.equal((await readdir(path.join(root, "uploads", "course-gifts"))).length, 1);
    assert.deepEqual(await readdir(path.join(root, "tmp", "uploads")), []);

    await add(joining);
    const newStudentGifts = (await received(joining)).gifts;
    assert.equal(newStudentGifts.length, 2);
    assert.equal(newStudentGifts.find((gift) => gift.id === link.id).details.url, url);
    const notification = await prisma.notification.findFirst({ where: { recipientId: joining.id, type: "COURSE_ENROLLED" } });
    assert.equal(notification.data.giftCount, 2);
    assert.equal((await call(`${gifts}/manage/${link.id}/stop`, teacher, { method: "PATCH" })).status, 204);
    await add(future);
    assert.deepEqual((await received(future)).gifts.map(({ id }) => id), [file.id]);
    assert.equal((await received(joining)).gifts.length, 2);

    await prisma.enrollment.update({ where: { id: enrollment.id }, data: { expiresAt: new Date(0) } });
    const courses = await call("/learning/my-courses", existing).then((response) => response.json());
    assert.equal(courses.meta.expiredCourses[0].giftCount, 1);
    assert.equal((await call(fileUrl, existing)).status, 200);

    const concurrentForm = linkForm("https://example.test/concurrent-gift");
    concurrentForm.set("includeCurrent", "true");
    const [publication, registration] = await Promise.all([
        publish(teacher, concurrentForm), enroll(outsider),
    ]);
    const concurrentGift = await dataOf(publication.status === 409
        ? await publish(teacher, concurrentForm)
        : publication, 201);
    await dataOf(registration.status === 409 ? await enroll(outsider) : registration);
    const matchingGifts = (await received(outsider)).gifts.filter(({ id }) => id === concurrentGift.id);
    assert.equal(matchingGifts.length, 1);

    const linkPath = `${gifts}/manage/${link.id}`;
    const filePath = `${gifts}/manage/${file.id}`;
    const patch = (endpoint, body, user = teacher) => call(endpoint, user, { method: "PATCH", body });
    const remove = (endpoint, user = teacher) => call(endpoint, user, { method: "DELETE" });
    const changedUrl = "https://example.test/updated";
    assert.equal((await patch(linkPath, linkForm(changedUrl), stranger)).status, 403);
    assert.equal((await patch(linkPath, { name: "Đổi sai", type: "FILE" })).status, 400);
    const changedLink = await dataOf(await patch(linkPath, { name: "Thẻ ôn tập mới", type: "LINK", url: changedUrl }));
    assert.equal(changedLink.id, link.id);
    assert.equal(changedLink.recipientCount, 1);
    assert.ok(changedLink.closedAt);
    assert.equal((await received(joining)).gifts.find(({ id }) => id === link.id).details.url, changedUrl);

    const renamed = await dataOf(await patch(filePath, { name: "Bài tập chỉnh sửa", type: "FILE" }));
    assert.equal(renamed.details.filename, "Bài tập.pdf");
    assert.equal(await (await call(fileUrl, existing)).text(), bytes);
    const replacement = new FormData();
    replacement.set("name", renamed.name);
    replacement.set("type", "FILE");
    replacement.set("file", new Blob(["new gift"]), "Đề mới.txt");
    const replaced = await dataOf(await patch(filePath, replacement));
    assert.equal(replaced.id, file.id);
    assert.equal(replaced.details.filename, "Đề mới.txt");
    assert.equal(await (await call(fileUrl, existing)).text(), "new gift");
    const storedFiles = path.join(root, "uploads", "course-gifts");
    assert.equal((await readdir(storedFiles)).length, 1);
    assert.ok(!(await readdir(storedFiles)).includes(storedGift.payload.key));

    assert.equal((await remove(filePath, stranger)).status, 403);
    assert.equal((await remove(filePath)).status, 204);
    assert.equal((await remove(filePath)).status, 204);
    assert.deepEqual(await readdir(storedFiles), []);
    assert.equal((await call(fileUrl, existing)).status, 404);
    assert.deepEqual((await received(existing)).gifts, []);
    assert.ok(!(await dataOf(await call(`${gifts}/preview`, existing))).some(({ id }) => id === file.id));
    assert.ok(!(await dataOf(await call(`${gifts}/manage`, teacher))).some(({ id }) => id === file.id));
    const expired = await call("/learning/my-courses", existing).then((response) => response.json());
    assert.equal(expired.meta.expiredCourses[0].giftCount, 0);
    assert.equal((await patch(filePath, replacement)).status, 404);
    assert.equal((await publish(teacher, form)).status, 410);
    assert.deepEqual(await readdir(storedFiles), []);
    assert.deepEqual(await readdir(path.join(root, "tmp", "uploads")), []);
});
