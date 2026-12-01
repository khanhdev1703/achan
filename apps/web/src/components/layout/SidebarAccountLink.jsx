import { ChevronRight } from "lucide-react";
import { NavLink } from "react-router-dom";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import useAuthStore from "@/stores/authStore";

export default function SidebarAccountLink({ onClick }) {
    const user = useAuthStore((state) => state.user);
    const role = user?.role === "ADMIN" ? "admin" : user?.role === "TEACHER" ? "teacher" : "student";

    return (
        <NavLink
            to={`/${role}/profile`}
            onClick={onClick}
            aria-label="Mở hồ sơ cá nhân"
            title="Hồ sơ cá nhân"
            className={({ isActive }) => `flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${isActive ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--surface-2)]"}`}
        >
            <UserAvatar user={user} className="h-9 w-9 rounded-full text-xs" />
            <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                    {user?.fullName || user?.name || "Tài khoản"}
                </p>
                <p className="truncate text-[12px] text-[var(--muted)]">{user?.email || "Hồ sơ cá nhân"}</p>
            </div>
            <ChevronRight size={17} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
        </NavLink>
    );
}
