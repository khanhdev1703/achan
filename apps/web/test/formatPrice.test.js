import test from "node:test";
import assert from "node:assert/strict";

import formatPrice from "../src/lib/format/formatPrice.js";

test("formatPrice: 0 và giá trị rỗng là miễn phí", () => {
    assert.equal(formatPrice(0), "Miễn phí");
    assert.equal(formatPrice(null), "Miễn phí");
    assert.equal(formatPrice(undefined), "Miễn phí");
});

test("formatPrice: giá dưới 1 triệu hiển thị dạng rút gọn theo nghìn", () => {
    assert.equal(formatPrice(299), "299k");
    assert.equal(formatPrice(599), "599k");
});

test("formatPrice: giá từ 1 triệu trở lên hiển thị theo triệu", () => {
    assert.equal(formatPrice(1200), "1,2tr");
    assert.equal(formatPrice(2000), "2tr");
});

test("formatPrice: nhận cả chuỗi số", () => {
    assert.equal(formatPrice("599"), "599k");
});
