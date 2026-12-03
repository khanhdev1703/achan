import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { resolveAvatarUrl } from '@/features/profile/avatars.js';

const ACCESS_TOKEN_KEY = 'access-token';

const getStoredAccessToken = () => {
    try {
        return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch (error) {
        console.error(
            'Không thể lấy token đăng nhập.',
            error
        );

        return null;
    }
};

const useAuthStore = create(
    devtools(
        (set) => ({
            accessToken: getStoredAccessToken(),
            user: null,
            passwordChanged: false,

            setAccessToken: (accessToken) => {
                localStorage.setItem(
                    ACCESS_TOKEN_KEY,
                    accessToken
                );

                set(
                    { accessToken, passwordChanged: false },
                    false,
                    'auth/setAccessToken'
                );
            },

            setUser: (user) => {
                set(
                    { user: user ? { ...user, avatar: resolveAvatarUrl(user.avatar) } : user },
                    false,
                    'auth/setUser'
                );
            },

            logout: (options) => {
                // Thu hồi refresh token phía server; lỗi mạng không
                // được chặn việc đăng xuất cục bộ.
                fetch(
                    `${import.meta.env?.VITE_API_URL || ""}/api/auth/logout`,
                    {
                        method: "POST",
                        credentials: "include",
                        keepalive: true,
                    }
                ).catch(() => {});

                localStorage.removeItem(
                    ACCESS_TOKEN_KEY
                );

                set(
                    {
                        accessToken: null,
                        user: null,
                        passwordChanged: options?.passwordChanged === true,
                    },
                    false,
                    'auth/logout'
                );
            },
        }),
        {
            name: 'AuthStore',
        }
    )
);

export default useAuthStore;
