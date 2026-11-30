import { useState } from "react";
import { NavLink, useMatch, useNavigate } from "react-router-dom";
import { Inbox, LogOut, Menu, User, X } from "lucide-react";

import SidebarBrand from "@/components/ui/SidebarBrand.jsx";
import ThemeSwitcher from "@/components/ui/ThemeSwitcher.jsx";
import useAuthStore from "@/stores/authStore";
import teacherMenuItems from "@/components/layout/teacher/teacherMenuItems.js";

import useTeacherRequestStore from "@/stores/teacherRequestStore.js";

const TeacherSidebar = () => {
    const requests = useTeacherRequestStore((state) => state.requests);
    const pendingCount = requests.filter((request) => request.status === "PENDING").length;
    const navigate = useNavigate();
    const isLessonEditor = useMatch("/teacher/courses/:courseId/lessons/:lessonId");
    const [mobileOpen, setMobileOpen] = useState(false);

    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    const closeMobileMenu = () => {
        setMobileOpen(false);
    };

    const renderNavigation = (isMobile = false) => {
        return (
            <nav className="flex-1 overflow-y-auto px-3 py-5">
                <div className="space-y-6">
                    {teacherMenuItems.map((section) => {
                        const visibleItems = section.items.filter((item) => item.isShowMenu);

                        if (!visibleItems.length) {
                            return null;
                        }

                        return (
                            <div key={section.section}>
                                {/* SECTION TITLE */}
                                <p className="mb-2 px-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                                    {section.section}
                                </p>

                                {/* MENU ITEMS */}
                                <div className="space-y-1">
                                    {visibleItems.map((item) => {
                                        const Icon = item.icon;

                                        return (
                                            <NavLink
                                                key={item.path}
                                                to={item.path}
                                                end={item.end}
                                                onClick={isMobile ? closeMobileMenu : undefined}
                                                className={({ isActive }) =>
                                                    [
                                                        "group relative flex min-h-11 items-center gap-3",
                                                        "rounded-lg px-3 py-2.5 pl-4",
                                                        "text-[14px] font-medium",
                                                        "transition-all duration-150",

                                                        isActive
                                                            ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]"
                                                            : [
                                                                  "text-[var(--muted)]",
                                                                  "hover:bg-[var(--surface-3)]",
                                                                  "hover:text-[var(--brand-text)]",
                                                              ].join(" "),
                                                    ].join(" ")
                                                }
                                            >
                                                {({ isActive }) => (
                                                    <>
                                                        {/* ACTIVE INDICATOR */}
                                                        <span
                                                            className={[
                                                                "absolute left-0 top-1/2",
                                                                "-translate-y-1/2",
                                                                "h-6 w-[4px]",
                                                                "rounded-r-full",
                                                                "transition-opacity duration-150",
                                                                isActive
                                                                    ? "bg-[var(--brand-solid)] opacity-100"
                                                                    : "opacity-0",
                                                            ].join(" ")}
                                                        />

                                                        <Icon
                                                            size={19}
                                                            strokeWidth={isActive ? 2.1 : 1.8}
                                                            className={[
                                                                "transition-colors duration-150",
                                                                isActive
                                                                    ? "text-[var(--brand-text)]"
                                                                    : "text-[var(--muted)] group-hover:text-[var(--brand-text)]",
                                                            ].join(" ")}
                                                        />

                                                        <span>{item.label}</span>
                                                        {item.path === "/teacher/notifications" &&
                                                            pendingCount > 0 && (
                                                                <span
                                                                    aria-label={`${pendingCount} chờ duyệt`}
                                                                    className="ml-auto rounded-full bg-[var(--brand-solid)] px-2 py-0.5 text-xs font-semibold text-white"
                                                                >
                                                                    {pendingCount > 99
                                                                        ? "99+"
                                                                        : pendingCount}
                                                                </span>
                                                            )}
                                                    </>
                                                )}
                                            </NavLink>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </nav>
        );
    };

    const renderProfile = () => {
        const displayName = user?.fullName || user?.name || "Giáo viên";

        const email = user?.email || "Tài khoản giáo viên";

        return (
            <div className="border-t border-[var(--line)] p-3">
                {/* PROFILE */}
                <div className="flex items-center gap-3 px-2 py-2">
                    <div
                        className={[
                            "flex h-9 w-9 shrink-0",
                            "items-center justify-center",
                            "rounded-full",
                            "bg-[var(--brand-soft)]",
                            "text-[var(--brand-text)]",
                        ].join(" ")}
                    >
                        <User size={17} strokeWidth={1.9} />
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                            {displayName}
                        </p>

                        <p className="truncate text-[12px] text-[var(--muted)]">{email}</p>
                    </div>
                </div>

                <ThemeSwitcher className="mt-2" />

                {/* LOGOUT */}
                <button
                    type="button"
                    onClick={handleLogout}
                    className={[
                        "mt-2 flex min-h-11 w-full items-center gap-3",
                        "rounded-button px-3 py-2.5",
                        "text-[14px] font-medium",
                        "text-[var(--muted)]",
                        "transition-colors duration-150",
                        "hover:bg-[var(--danger-soft)]",
                        "hover:text-[var(--danger)]",
                    ].join(" ")}
                >
                    <LogOut size={18} strokeWidth={1.9} />

                    <span>Đăng xuất</span>
                </button>
            </div>
        );
    };

    return (
        <>
            {/* =========================================================
                DESKTOP SIDEBAR
            ========================================================= */}
            <aside
                className={[
                    "fixed inset-y-0 left-0 z-40",
                    "hidden lg:flex",
                    "w-64",
                    "flex-col",
                    "border-r border-[var(--line)]",
                    "bg-[var(--surface)]",
                ].join(" ")}
            >
                {/* LOGO */}
                <div className="page-band flex h-16 shrink-0 items-center px-4">
                    <SidebarBrand />
                </div>

                {/* NAVIGATION */}
                {renderNavigation()}

                {/* PROFILE */}
                {renderProfile()}
            </aside>

            {/* =========================================================
                MOBILE HEADER
            ========================================================= */}
            {!isLessonEditor && (
                <header
                    className={[
                        "page-band sticky top-0 z-40 flex h-16 shrink-0 lg:hidden",
                        "items-center justify-between",
                        "px-4",
                    ].join(" ")}
                >
                    <SidebarBrand />

                    <div className="flex items-center gap-1">
                        <NavLink
                            to="/teacher/notifications"
                            aria-label={`Yêu cầu học, ${pendingCount} chờ duyệt`}
                            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--brand-soft)]"
                        >
                            <Inbox size={22} />
                            {pendingCount > 0 && (
                                <span className="absolute -right-0.5 top-0 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-solid)] px-1 text-[11px] font-bold text-white">
                                    {pendingCount > 99 ? "99+" : pendingCount}
                                </span>
                            )}
                        </NavLink>
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Mở menu"
                            disabled={mobileOpen}
                            className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] ${mobileOpen ? "invisible" : ""}`}
                        >
                            <Menu size={22} strokeWidth={2} />
                        </button>
                    </div>
                </header>
            )}

            {/* =========================================================
                MOBILE OVERLAY
            ========================================================= */}
            {mobileOpen && (
                <button
                    type="button"
                    aria-label="Đóng menu"
                    onClick={closeMobileMenu}
                    className={["fixed inset-0 z-[60]", "bg-[var(--solid)]/30", "lg:hidden"].join(
                        " ",
                    )}
                />
            )}

            {/* =========================================================
                MOBILE DRAWER
            ========================================================= */}
            <aside
                aria-hidden={!mobileOpen}
                inert={!mobileOpen}
                className={[
                    "fixed inset-y-0 left-0 z-[70]",
                    "flex lg:hidden",
                    "w-[280px] max-w-[85vw]",
                    "flex-col",
                    "bg-[var(--surface)]",
                    "shadow-xl",
                    "transition-transform duration-300 ease-out",
                    mobileOpen ? "translate-x-0" : "-translate-x-full",
                ].join(" ")}
            >
                {/* DRAWER HEADER */}
                <div className="page-band flex h-16 shrink-0 items-center justify-between px-4">
                    <SidebarBrand />

                    <button
                        type="button"
                        onClick={closeMobileMenu}
                        aria-label="Đóng menu"
                        className={[
                            "flex h-11 w-11 items-center justify-center",
                            "rounded-full",
                            "text-[var(--muted)]",
                            "transition-colors duration-150",
                            "hover:bg-[var(--surface-2)]",
                            "hover:text-[var(--ink)]",
                        ].join(" ")}
                    >
                        <X size={22} strokeWidth={2} />
                    </button>
                </div>

                {/* DIVIDER */}
                <div className="mx-4 h-px bg-[var(--line)]" />

                {/* NAVIGATION */}
                {renderNavigation(true)}

                {/* PROFILE */}
                {renderProfile()}
            </aside>
        </>
    );
};

export default TeacherSidebar;
