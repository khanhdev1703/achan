import test from "node:test";
import assert from "node:assert/strict";

import formatPrice, {
    formatPriceFull,
    getCoursePricing,
} from "../src/lib/format/formatPrice.js";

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

test("formatPriceFull: hiển thị đầy đủ đồng", () => {
    assert.equal(formatPriceFull(599), "599.000 ₫");
    assert.equal(formatPriceFull(1200), "1.200.000 ₫");
    assert.equal(formatPriceFull(null), "0 ₫");
});

test("getCoursePricing: có khuyến mãi khi giá gốc lớn hơn giá bán", () => {
    const pricing = getCoursePricing({ price: 299, listPrice: 599 });

    assert.equal(pricing.hasDiscount, true);
    assert.equal(pricing.isFree, false);
    assert.equal(pricing.price, 299);
    assert.equal(pricing.listPrice, 599);
    assert.equal(pricing.discountPercent, 50);
    assert.equal(pricing.saving, 300);
});

test("getCoursePricing: không khuyến mãi khi thiếu hoặc bằng giá gốc", () => {
    assert.equal(getCoursePricing({ price: 299 }).hasDiscount, false);
    assert.equal(getCoursePricing({ price: 299, listPrice: 299 }).hasDiscount, false);
    assert.equal(getCoursePricing({ price: 299, listPrice: 199 }).listPrice, null);
    assert.equal(
        getCoursePricing({ price: 299, listPrice: 599 }).listPrice,
        599
    );
});

test("getCoursePricing: khóa miễn phí bỏ qua giá gốc", () => {
    const pricing = getCoursePricing({ price: 0, listPrice: 599 });

    assert.equal(pricing.isFree, true);
    assert.equal(pricing.hasDiscount, false);
    assert.equal(pricing.listPrice, null);
});

test("getCoursePricing: làm tròn phần trăm giảm", () => {
    assert.equal(
        getCoursePricing({ price: 199, listPrice: 299 }).discountPercent,
        33
    );
    assert.equal(
        getCoursePricing({ price: 1200, listPrice: 1600 }).discountPercent,
        25
    );
});
