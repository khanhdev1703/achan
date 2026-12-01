export const validatePassword = (newPassword, confirmPassword) => {
    if (typeof newPassword !== "string" || !newPassword.length)
        return "Vui lòng nhập mật khẩu mới.";
    if (/\s/u.test(newPassword))
        return "Mật khẩu không được chứa dấu cách hoặc ký tự khoảng trắng.";
    if (newPassword !== confirmPassword) return "Mật khẩu xác nhận không khớp.";
    return "";
};

export const generatePassword = () => {
    const alphabet =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    const values = crypto.getRandomValues(new Uint8Array(20));
    return (
        "Ac9!" + Array.from(values, (value) => alphabet[value & 63]).join("")
    );
};
