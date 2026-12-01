import { ChevronLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import useAuthStore from "@/stores/authStore";

export default function ProfileHeader({ actions, className = "" }) {
    const role = useAuthStore((state) => state.user?.role);
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const section = pathname.split("/").filter(Boolean)[2];
    const title = { personal: "Thông tin cá nhân", password: "Đổi mật khẩu", help: "Trợ giúp" }[section] || "Hồ sơ";
    const backTo = section ? `/${role?.toLowerCase() || "student"}/profile` : null;
    const maxWidthClassName = role === "TEACHER" && !section ? "max-w-[375px] sm:max-w-[560px]" : "max-w-[720px]";

    return (
        <header data-profile-header className={`page-band relative z-30 h-16 shrink-0 ${role === "ADMIN" ? "lg:h-20" : ""} ${className}`}>
            <div className={`mx-auto flex h-full w-full items-center gap-2 px-4 sm:px-6 ${maxWidthClassName}`}>
                {backTo && (
                    <button
                        type="button"
                        onClick={() => navigate(backTo)}
                        aria-label="Quay lại"
                        className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                    >
                        <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                )}
                <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--ink)]">{title}</h1>
                {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
            </div>
        </header>
    );
}
