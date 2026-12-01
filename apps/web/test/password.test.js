import test from "node:test";
import assert from "node:assert/strict";
import {
    generatePassword,
    validatePassword,
} from "../src/features/profile/password.js";

test("password accepts simple and long values without strength constraints", () => {
    for (const password of [
        "1",
        "a",
        "123",
        "short",
        "ລ",
        "ລ".repeat(1000),
        "a".repeat(10000),
    ])
        assert.equal(validatePassword(password, password), "");
});

test("password rejects empty/mismatch and whitespace without silently trimming", () => {
    for (const password of [
        "",
        " ",
        " 123",
        "123 ",
        "12 3",
        "1\t2",
        "1\n2",
        "1\u00a02",
        "1\u30002",
        undefined,
        null,
    ])
        assert.ok(validatePassword(password, password));
    assert.ok(validatePassword("1", "2"));
});

test("generated passwords contain no spaces and pass validation", () => {
    const passwords = Array.from({ length: 20 }, generatePassword);
    assert.equal(new Set(passwords).size, 20);
    for (const password of passwords) {
        assert.equal(password.length, 24);
        assert.equal(/\s/u.test(password), false);
        assert.equal(validatePassword(password, password), "");
    }
});
