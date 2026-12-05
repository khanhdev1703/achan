// src/api/apiClient.js

import axios from "axios";
import useAuthStore from "@/stores/authStore";
import { shouldLogoutSession, isSessionInvalidError } from "@/lib/session";

const baseURL = `${import.meta.env.VITE_API_URL || ""}/api`;

const apiClient = axios.create({
    baseURL,
    timeout: 10000,
    // Cần gửi kèm cookie để API đặt được cookie phiên media
    // và cookie refresh token.
    withCredentials: true,
});

// Access token hết hạn sau 15 phút; đổi refresh token trong cookie lấy
// token mới. Mọi request lỗi 401 cùng lúc dùng chung một lượt refresh.
let refreshPromise = null;

const requestNewAccessToken = (
    expectedAccessToken = useAuthStore.getState().accessToken
) => {
    if (!refreshPromise) {
        refreshPromise = axios
            .post(`${baseURL}/auth/refresh`, null, {
                withCredentials: true,
                timeout: 10000,
            })
            .then((response) => {
                const data = response.data?.data;
                const accessToken = data?.accessToken;

                if (!accessToken) {
                    throw new Error(
                        response.data?.message ||
                            "Không gia hạn được phiên đăng nhập."
                    );
                }

                // Người dùng đã đăng xuất hoặc đăng nhập tài khoản khác
                // trong lúc chờ: không ghi đè phiên mới.
                if (
                    useAuthStore.getState().accessToken ===
                    expectedAccessToken
                ) {
                    useAuthStore
                        .getState()
                        .setAccessToken(accessToken);

                    if (data.user) {
                        useAuthStore
                            .getState()
                            .setUser(data.user);
                    }
                }

                return accessToken;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
};

export { requestNewAccessToken as refreshAccessToken };

apiClient.interceptors.request.use(
    (config) => {
        const accessToken =
            useAuthStore.getState().accessToken;

        if (accessToken) {
            config.headers.Authorization =
                `Bearer ${accessToken}`;
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// ==========================================
// Response interceptor
// ==========================================

apiClient.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        const { accessToken, logout } =
            useAuthStore.getState();
        const original = error?.config;

        if (!shouldLogoutSession(error, accessToken)) {
            return Promise.reject(error);
        }

        // Thử gia hạn một lần rồi gửi lại đúng request vừa lỗi.
        if (original && !original._retried) {
            original._retried = true;

            return requestNewAccessToken(accessToken)
                .catch((refreshError) => {
                    // Server từ chối refresh (cookie hết hạn/bị thu hồi)
                    // thì phiên thật sự kết thúc; lỗi mạng thì giữ phiên
                    // để lần request sau thử lại.
                    if (isSessionInvalidError(refreshError) && useAuthStore.getState().accessToken === accessToken) {
                        logout();
                    }

                    throw error;
                })
                .then(() => apiClient(original));
        }

        // ProtectedRoute thấy token rỗng sẽ tự đưa về /login,
        // không reload cả trang như trước
        logout();

        return Promise.reject(error);
    }
);

export default apiClient;
