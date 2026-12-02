// Giá khóa học được lưu theo đơn vị nghìn đồng:
// 0   = miễn phí
// 299 = 299.000 VNĐ
// 1200 = 1.200.000 VNĐ

const toAmount = (value) => {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

const formatPrice = (price) => {
    const value = toAmount(price);

    if (value <= 0) {
        return "Miễn phí";
    }

    if (value < 1000) {
        return `${value.toLocaleString("vi-VN")}k`;
    }

    return `${(value / 1000).toLocaleString("vi-VN", {
        maximumFractionDigits: 1,
    })}tr`;
};

export const formatPriceFull = (price) =>
    `${new Intl.NumberFormat("vi-VN").format(toAmount(price) * 1000)} ₫`;

export const getCoursePricing = ({ price, listPrice } = {}) => {
    const amount = toAmount(price);
    const original = toAmount(listPrice);
    const isFree = amount <= 0;
    const hasDiscount = !isFree && original > amount;

    return {
        price: amount,
        listPrice: hasDiscount ? original : null,
        isFree,
        hasDiscount,
        discountPercent: hasDiscount
            ? Math.round((1 - amount / original) * 100)
            : 0,
        saving: hasDiscount ? original - amount : 0,
    };
};

export default formatPrice;
