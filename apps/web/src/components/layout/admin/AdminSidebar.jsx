import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
    LogOut,
    Menu,
    ShieldCheck,
    User,
    X,
} from "lucide-react";

import SidebarBrand from "@/components/ui/SidebarBrand.jsx";
import ThemeSwitcher from "@/components/ui/ThemeSwitcher.jsx";
import useAuthStore from "@/stores/authStore";
import adminCollectionItems, {
    adminDashboardItem,
} from "@/features/admin/adminMenuItems.js";

const linkClass = ({ isActive }) => {
    return [
        "group relative flex min-h-11 items-center gap-3",
        "rounded-lg px-3 py-2.5 pl-4",
        "text-[14px]",
        "transition-all duration-150",

        isActive
            ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]"
            : "font-medium text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--brand-text)]",
    ].join(" ");
};

const AdminSidebar = () => {
    const navigate = useNavigate();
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
        const DashboardIcon = adminDashboardItem.icon;

        return (
            <nav className="flex-1 overflow-y-auto px-2 py-4">
                <NavLink
                    to={adminDashboardItem.path}
                    end={adminDashboardItem.end}
                    onClick={isMobile ? closeMobileMenu : undefined}
                    className={linkClass}
                >
                    {({ isActive }) => (
                        <>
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

                            <span
                                className={[
                                    "flex items-center gap-3",
                                    isActive
                                        ? "text-[var(--brand-text)]"
                                        : "text-[var(--muted)] group-hover:text-[var(--brand-text)]",
                                ].join(" ")}
                            >
                                <span
                                    className={[
                                        "shrink-0",
                                        isActive
                                            ? "text-[var(--brand-text)]"
                                            : "text-[var(--muted)]",
                                    ].join(" ")}
                                >
                                    <DashboardIcon
                                        size={19}
                                        strokeWidth={
                                            isActive ? 2.1 : 1.8
                                        }
                                    />
                                </span>

                                <span>
                                    {adminDashboardItem.label}
                                </span>
                            </span>
                        </>
                    )}
                </NavLink>

                <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between px-3">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                            Collections
                        </p>

                        <span className="text-[12px] text-[var(--muted)]">
                            {adminCollectionItems.length}
                        </span>
                    </div>

                    <div className="space-y-0.5">
                        {adminCollectionItems.map((item) => {
                            const Icon = item.icon;

                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    title={`${item.label} — ${item.hint}`}
                                    onClick={
                                        isMobile
                                            ? closeMobileMenu
                                            : undefined
                                    }
                                    className={linkClass}
                                >
                                    {({ isActive }) => (
                                        <>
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
                                                size={18}
                                                strokeWidth={
                                                    isActive
                                                        ? 2.1
                                                        : 1.8
                                                }
                                                className={[
                                                    "shrink-0 transition-colors duration-150",
                                                    isActive
                                                        ? "text-[var(--brand-text)]"
                                                        : "text-[var(--muted)] group-hover:text-[var(--brand-text)]",
                                                ].join(" ")}
                                            />

                                            <span className="truncate">
                                                {item.label}
                                            </span>
                                        </>
                                    )}
                                </NavLink>
                            );
                        })}
                    </div>
                </div>
            </nav>
        );
    };

    const renderProfile = () => {
        const displayName = user?.name || "Quản trị viên";
        const email = user?.email || "Tài khoản quản trị";

        return (
            <div className="border-t border-[var(--line)] p-3">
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

                        <p className="truncate text-[12px] text-[var(--muted)]">
                            {email}
                        </p>
                    </div>
                </div>

                <ThemeSwitcher className="mt-2" />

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
            {/* DESKTOP SIDEBAR */}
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
                <div className="page-band flex h-16 shrink-0 items-center gap-2 px-4">
                    <SidebarBrand />
                </div>

                {renderNavigation()}

                {renderProfile()}
            </aside>

            {/* MOBILE HEADER */}
            <header
                className={[
                    "page-band sticky top-0 z-40 flex h-16 shrink-0 lg:hidden",
                    "items-center justify-between",
                    "px-4",
                ].join(" ")}
            >
                <div className="flex min-w-0 items-center gap-2">
                    <SidebarBrand />

                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2 py-1 text-[12px] font-semibold text-[var(--brand-text)]">
                        <ShieldCheck size={13} />
                        Quản trị
                    </span>
                </div>

                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    aria-label="Mở menu"
                    disabled={mobileOpen}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] ${mobileOpen ? "invisible" : ""}`}
                >
                    <Menu size={22} strokeWidth={2} />
                </button>
            </header>

            {/* MOBILE OVERLAY */}
            {mobileOpen && (
                <button
                    type="button"
                    aria-label="Đóng menu"
                    onClick={closeMobileMenu}
                    className={[
                        "fixed inset-0 z-[60]",
                        "bg-[var(--solid)]/30",
                        "lg:hidden",
                    ].join(" ")}
                />
            )}

            {/* MOBILE DRAWER */}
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
                    mobileOpen
                        ? "translate-x-0"
                        : "-translate-x-full",
                ].join(" ")}
            >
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

                <div className="mx-4 h-px bg-[var(--line)]" />

                {renderNavigation(true)}

                {renderProfile()}
            </aside>
        </>
    );
};

export default AdminSidebar;
