import test from "node:test";
import assert from "node:assert/strict";

import {
    prettyJson,
    parseJsonObject,
    documentFields,
    requiredCreateFields,
    pickEditableDocument,
    buildCreateTemplate,
    formatDateTimeVN,
} from "../src/features/admin/document.js";

const table = {
    key: "course",
    fields: [
        { key: "id", type: "id", readOnly: true },
        { key: "teacherId", type: "ref", required: true },
        { key: "title", type: "text", required: true },
        { key: "price", type: "int" },
        { key: "status", type: "bool" },
        {
            key: "description",
            type: "textarea",
            nullable: true,
        },
        { key: "createdAt", type: "date", readOnly: true },
        { key: "updatedAt", type: "date", readOnly: true },
    ],
};

const row = {
    id: "6af56729afd1bcb06dc6be5f",
    teacherId: "6af56729afd1bcb06dc6be60",
    title: "Khóa A",
    price: 299,
    status: true,
    description: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
};

test("JSON đẹp và parse object", () => {
    assert.equal(prettyJson({ a: 1 }), '{\n  "a": 1\n}');

    const parsed = parseJsonObject('{"role":"STUDENT"}');
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.value, { role: "STUDENT" });
});

test("từ chối JSON không hợp lệ hoặc không phải object", () => {
    assert.equal(parseJsonObject("").ok, false);
    assert.equal(parseJsonObject("{bad").ok, false);
    assert.equal(parseJsonObject("[1,2]").ok, false);
    assert.equal(parseJsonObject("null").ok, false);
    assert.equal(parseJsonObject("123").ok, false);
});

test("document sửa được bỏ _id và trường hệ thống", () => {
    const keys = documentFields(table).map((field) => field.key);

    assert.deepEqual(keys, [
        "teacherId",
        "title",
        "price",
        "status",
        "description",
    ]);

    assert.equal(keys.includes("id"), false);
    assert.equal(keys.includes("createdAt"), false);

    assert.deepEqual(pickEditableDocument(table, row), {
        teacherId: "6af56729afd1bcb06dc6be60",
        title: "Khóa A",
        price: 299,
        status: true,
        description: null,
    });
});

test("template tạo mới chỉ chứa trường bắt buộc", () => {
    assert.deepEqual(
        requiredCreateFields(table).map((field) => field.key),
        ["teacherId", "title"]
    );

    assert.deepEqual(buildCreateTemplate(table), {
        teacherId: "",
        title: "",
    });
});

test("template tài khoản không chứa mật khẩu", () => {
    const userTable = {
        key: "user",
        fields: [
            { key: "id", type: "id", readOnly: true },
            { key: "name", type: "text", required: true },
            { key: "email", type: "text", required: true },
            {
                key: "password",
                type: "password",
                createOnly: true,
                required: true,
            },
            { key: "role", type: "enum", options: [{ value: "STUDENT" }] },
        ],
    };

    assert.deepEqual(buildCreateTemplate(userTable), {
        name: "",
        email: "",
    });
});

test("hiển thị ngày giờ hệ thống", () => {
    assert.equal(formatDateTimeVN(null), "—");
    assert.ok(formatDateTimeVN(row.createdAt).includes("2026"));
});
