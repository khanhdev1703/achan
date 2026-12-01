// src/api/apiClient.js

import axios from "axios";
import useAuthStore from "@/stores/authStore";
import { shouldLogoutSession } from "@/lib/session";

const apiClient = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ""}/api`,
    timeout: 10000,
    // Cần gửi kèm cookie để API đặt được cookie phiên media.
    withCredentials: true,
});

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

        // Chỉ đăng xuất khi server báo phiên không còn hiệu lực.
        // Mất mạng, timeout hay lỗi máy chủ thì giữ nguyên phiên.
        if (shouldLogoutSession(error, accessToken)) {
            // ProtectedRoute thấy token rỗng sẽ tự đưa về /login,
            // không reload cả trang như trước
            logout();
        }

        return Promise.reject(error);
    }
);

export default apiClient;
