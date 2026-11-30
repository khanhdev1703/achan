import test from "node:test";
import assert from "node:assert/strict";

import {
    ADMIN_TABLES,
    getTable,
    buildSearchWhere,
    buildFilterWhere,
    parseFilterJson,
    coerceFieldValue,
    pickCreateData,
    pickUpdateData,
    sanitizeRow,
    buildOptionLabel,
    summarizeSchema,
} from "../src/modules/admin/admin.tables.js";

const TABLE_KEYS = [
    "user",
    "course",
    "lesson",
    "lessonDocument",
    "enrollment",
    "enrollmentRequest",
    "lessonProgress",
    "studyActivity",
    "quiz",
    "question",
    "questionOption",
    "quizAttempt",
    "quizAnswer",
    "certificate",
    "notification",
];

test("admin phủ đủ 15 bảng dữ liệu gốc", () => {
    assert.equal(ADMIN_TABLES.length, TABLE_KEYS.length);

    const keys = ADMIN_TABLES.map((table) => table.key);

    TABLE_KEYS.forEach((key) => {
        assert.ok(keys.includes(key), `thiếu bảng ${key}`);
    });

    ADMIN_TABLES.forEach((table) => {
        assert.equal(table.fields[0].key, "id");
        assert.ok(table.listFields.length > 0);

        const fieldKeys = table.fields.map((field) => field.key);

        table.listFields.forEach((key) => {
            assert.ok(
                fieldKeys.includes(key),
                `${table.key}.listFields có trường lạ: ${key}`
            );
        });

        table.searchFields.forEach((key) => {
            assert.ok(
                fieldKeys.includes(key),
                `${table.key}.searchFields có trường lạ: ${key}`
            );
        });

        table.fields
            .filter((field) => field.type === "ref")
            .forEach((field) => {
                assert.ok(
                    getTable(field.refTable),
                    `${table.key}.${field.key} trỏ tới bảng lạ`
                );
            });

        if (table.key !== "user") {
            assert.equal(fieldKeys.includes("password"), false);
        }
    });
});

test("bảng lạ không tồn tại", () => {
    assert.equal(getTable("order"), null);
});

test("tìm kiếm dựng OR không phân biệt hoa thường", () => {
    assert.deepEqual(buildSearchWhere(getTable("user"), "  an  "), {
        OR: [
            { name: { contains: "an", mode: "insensitive" } },
            { email: { contains: "an", mode: "insensitive" } },
            { studentCode: { contains: "an", mode: "insensitive" } },
        ],
    });

    assert.deepEqual(buildSearchWhere(getTable("user"), "   "), {});
    assert.deepEqual(
        buildSearchWhere(getTable("enrollment"), "abc"),
        {}
    );
});

test("ép kiểu số nguyên, enum, ngày và JSON", () => {
    const courseTable = getTable("course");
    const price = courseTable.fields.find(
        (field) => field.key === "price"
    );

    assert.equal(coerceFieldValue(price, "299"), 299);
    assert.throws(() => coerceFieldValue(price, 1.5));
    assert.throws(() => coerceFieldValue(price, -1));

    const role = getTable("user").fields.find(
        (field) => field.key === "role"
    );

    assert.equal(coerceFieldValue(role, "TEACHER"), "TEACHER");
    assert.throws(() => coerceFieldValue(role, "BOSS"));

    const description = courseTable.fields.find(
        (field) => field.key === "description"
    );

    // Trường cho phép null: ô trống lưu null thay vì chuỗi rỗng.
    assert.equal(coerceFieldValue(description, "   "), null);

    const vocabulary = getTable("lesson").fields.find(
        (field) => field.key === "vocabulary"
    );

    assert.deepEqual(
        coerceFieldValue(vocabulary, '[{"vietnamese":"a"}]'),
        [{ vietnamese: "a" }]
    );
    assert.throws(() => coerceFieldValue(vocabulary, "{bad"));

    const expiresAt = getTable("enrollment").fields.find(
        (field) => field.key === "expiresAt"
    );

    assert.ok(
        coerceFieldValue(expiresAt, "2026-12-01T00:00:00.000Z") instanceof
            Date
    );
});

test("cập nhật chỉ nhận trường whitelisted", () => {
    const table = getTable("user");

    const data = pickUpdateData(table, {
        name: "  An  ",
        isDelete: true,
    });

    assert.deepEqual(data, {
        name: "An",
        isDelete: true,
    });

    assert.throws(
        () => pickUpdateData(table, { password: "secret123" }),
        /chỉ dùng khi tạo mới/
    );

    assert.throws(
        () => pickUpdateData(table, { id: "x" }),
        /trường chỉ đọc/
    );

    assert.throws(
        () => pickUpdateData(table, { unknown: 1 }),
        /Trường không tồn tại/
    );

    assert.throws(
        () => pickUpdateData(table, {}),
        /Không có thông tin cần cập nhật/
    );
});

test("tạo document bắt buộc trường cần thiết và đúng kiểu", () => {
    const course = getTable("course");

    assert.throws(
        () => pickCreateData(course, { title: "Khóa A" }),
        /Giáo viên không được để trống/
    );

    const data = pickCreateData(course, {
        teacherId: "6af56729afd1bcb06dc6be60",
        title: "  Khóa A  ",
        price: "100",
    });

    assert.deepEqual(data, {
        teacherId: "6af56729afd1bcb06dc6be60",
        title: "Khóa A",
        price: 100,
    });

    assert.throws(
        () =>
            pickCreateData(getTable("user"), {
                name: "A",
                email: "a@example.com",
                password: "12345",
            }),
        /ít nhất 6 ký tự/
    );
});

test("bộ lọc JSON dựng where theo trường và toán tử", () => {
    assert.deepEqual(
        buildFilterWhere(getTable("user"), {
            role: "TEACHER",
            name: { $contains: "An" },
        }),
        {
            role: { equals: "TEACHER" },
            name: { contains: "An" },
        }
    );

    assert.deepEqual(
        buildFilterWhere(getTable("course"), {
            price: { $gte: 100, $lt: 500 },
            status: true,
        }),
        {
            price: { gte: 100, lt: 500 },
            status: { equals: true },
        }
    );

    assert.deepEqual(
        buildFilterWhere(getTable("user"), {
            id: "6af56729afd1bcb06dc6be5f",
        }),
        {
            id: { equals: "6af56729afd1bcb06dc6be5f" },
        }
    );

    assert.throws(() =>
        buildFilterWhere(getTable("user"), { nope: 1 })
    );
    assert.throws(() =>
        buildFilterWhere(getTable("user"), {
            name: { $regex: "x" },
        })
    );
    assert.throws(() =>
        buildFilterWhere(getTable("user"), {
            password: "x",
        })
    );
});

test("bộ lọc JSON phải là object hợp lệ", () => {
    assert.deepEqual(parseFilterJson(""), {});
    assert.deepEqual(parseFilterJson('{"role":"STUDENT"}'), {
        role: "STUDENT",
    });
    assert.throws(() => parseFilterJson("{bad"), /JSON/);
    assert.throws(() => parseFilterJson("[1,2]"), /object JSON/);
});

test("không trả mật khẩu ra API", () => {
    const row = sanitizeRow(getTable("user"), {
        id: "1",
        name: "A",
        password: "hash",
    });

    assert.equal("password" in row, false);

    const course = { id: "2", title: "C" };

    assert.equal(sanitizeRow(getTable("course"), course), course);
});

test("nhãn tham chiếu dễ đọc và có giới hạn độ dài", () => {
    assert.equal(
        buildOptionLabel(getTable("user"), {
            id: "1",
            name: "Nguyễn Văn A",
            email: "a@b.c",
        }),
        "Nguyễn Văn A · a@b.c"
    );

    const long = buildOptionLabel(getTable("question"), {
        id: "2",
        content: "x".repeat(120),
    });

    assert.ok(long.length <= 83);
});

test("schema tổng hợp tên field và kiểu dữ liệu từ mẫu", () => {
    const summary = summarizeSchema(getTable("user"), [
        {
            id: "1",
            name: "An",
            role: "TEACHER",
            extra: { a: 1 },
        },
        {
            id: "2",
            name: "Bình",
            role: null,
        },
    ]);

    assert.equal(summary.sampled, 2);

    const idField = summary.fields.find(
        (field) => field.key === "id"
    );

    assert.equal(idField.present, 2);
    assert.equal(idField.percentage, 100);
    assert.deepEqual(idField.types, [
        { type: "string", count: 2 },
    ]);

    const roleField = summary.fields.find(
        (field) => field.key === "role"
    );

    assert.deepEqual(roleField.types, [
        { type: "string", count: 1 },
        { type: "null", count: 1 },
    ]);

    assert.equal(
        summary.fields.some((field) => field.key === "password"),
        false
    );

    assert.equal(summary.unknownFields.length, 1);
    assert.equal(summary.unknownFields[0].key, "extra");
    assert.deepEqual(summary.unknownFields[0].types, [
        { type: "object", count: 1 },
    ]);
});
