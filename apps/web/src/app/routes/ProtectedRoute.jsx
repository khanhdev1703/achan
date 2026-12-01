import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

import useAuthStore from "@/stores/authStore";
import Loading from "@/components/ui/Loading.jsx";
import profileApi from "@/features/profile/api.js";
import authApi from "@/features/auth/api.js";

const ProtectedRoute = ({ redirectTo = "/login" }) => {
    const accessToken = useAuthStore(
        (state) => state.accessToken
    );

    const user = useAuthStore(
        (state) => state.user
    );

    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let active = true;

        const loadUser = async () => {
            if (!accessToken) {
                setLoading(false);
                return;
            }

            // Mở phiên học liệu song song; lỗi phiên media
            // không đăng xuất người dùng.
            const [profile] = await Promise.allSettled([
                user
                    ? Promise.resolve()
                    : profileApi.getMe(),
                authApi.openMediaSession(),
            ]);

            if (!active) {
                return;
            }

            // Chỉ server được kết luận phiên hết hiệu lực; khi đó
            // apiClient đã đăng xuất theo mã lỗi. Lỗi mạng hay lỗi
            // máy chủ thì giữ phiên và cho thử lại.
            setFailed(profile.status === "rejected");
            setLoading(false);
        };

        loadUser();

        return () => {
            active = false;
        };
    }, [accessToken, user, reloadKey]);

    const handleRetry = () => {
        setFailed(false);
        setLoading(true);
        setReloadKey((key) => key + 1);
    };

    const handleLogout = () => {
        useAuthStore.getState().logout();
    };

    if (!accessToken) {
        return (
            <Navigate
                to={redirectTo}
                replace
            />
        );
    }

    if (loading) {
        return (
            <Loading text="Đang kiểm tra tài khoản..." />
        );
    }

    if (failed) {
        return (
            <div className="flex min-h-dvh items-center justify-center bg-[var(--surface-3)] px-4">
                <div className="flex w-full max-w-[420px] flex-col items-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-10 text-center">
                    <p className="text-sm font-medium text-[var(--ink)]">
                        Không tải được tài khoản
                    </p>

                    <p className="mt-2 text-sm text-[var(--muted)]">
                        Kiểm tra kết nối mạng rồi thử lại. Phiên đăng
                        nhập của bạn vẫn được giữ nguyên.
                    </p>

                    <button
                        type="button"
                        onClick={handleRetry}
                        className="mt-5 rounded-button bg-[var(--brand-solid)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    >
                        Thử lại
                    </button>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-3 text-sm font-medium text-[var(--muted)] underline-offset-4 hover:underline"
                    >
                        Đăng xuất
                    </button>
                </div>
            </div>
        );
    }

    return <Outlet />;
};

export default ProtectedRoute;
