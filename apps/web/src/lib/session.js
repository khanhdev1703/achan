// Mã này chỉ được đặt khi server xác nhận phiên đăng nhập không còn
// dùng được; mọi lỗi khác (mất mạng, 5xx) phải giữ nguyên phiên.
export const SESSION_INVALID_CODE =
    "AUTH_SESSION_INVALID";

const readAuthorization = (headers) => {
    if (!headers) {
        return null;
    }

    if (typeof headers.get === "function") {
        const value = headers.get("Authorization");

        if (typeof value === "string" && value) {
            return value;
        }
    }

    const value =
        headers.Authorization ?? headers.authorization;

    return typeof value === "string" ? value : null;
};

export const getRequestAccessToken = (config) => {
    const authorization = readAuthorization(
        config?.headers
    );

    if (!authorization) {
        return null;
    }

    const [type, token] = authorization.split(" ");

    return type === "Bearer" && token ? token : null;
};

export const isSessionInvalidError = (error) =>
    error?.response?.status === 401 &&
    error?.response?.data?.code === SESSION_INVALID_CODE;

// Đăng xuất khi server báo phiên hỏng và request lỗi mang đúng token
// hiện tại, để request cũ trả về muộn không xoá phiên vừa đăng nhập lại.
export const shouldLogoutSession = (error, accessToken) =>
    Boolean(accessToken) &&
    isSessionInvalidError(error) &&
    getRequestAccessToken(error?.config) === accessToken;
