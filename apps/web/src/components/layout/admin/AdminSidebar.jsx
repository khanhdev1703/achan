import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Menu, ShieldCheck, X } from "lucide-react";
import SidebarBrand from "@/components/ui/SidebarBrand.jsx";
import ProfileHeader from "@/features/profile/components/ProfileHeader.jsx";
import SidebarAccountLink from "@/components/layout/SidebarAccountLink.jsx";
import SidebarLogoutButton from "@/components/layout/SidebarLogoutButton.jsx";
import { adminWorkspaceItems } from "@/features/admin/adminMenuItems.js";

export default function AdminSidebar() {
    const location = useLocation();
    const isProfile = location.pathname === "/admin/profile" || location.pathname.startsWith("/admin/profile/");
    const drawer = useRef(null);
    const menuButton = useRef(null);
    const previousOverflow = useRef("");
    const close = () => {
        if (!drawer.current?.open) return;
        document.body.style.overflow = previousOverflow.current;
        drawer.current.close();
    };
    useEffect(() => {
        const dialog = drawer.current;
        return () => {
            if (dialog.open) document.body.style.overflow = previousOverflow.current;
        };
    }, []);
    const open = () => {
        previousOverflow.current = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        drawer.current.showModal();
    };
    const navigation = (
        <nav
            aria-label="Quản trị"
            className="flex-1 space-y-1 overflow-y-auto px-3 py-6"
        >
            <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.15em] text-[var(--faint)]">
                KHÔNG GIAN ĐIỀU HÀNH
            </p>
            {adminWorkspaceItems.map(({ icon: Icon, ...item }) => (
                <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={close}
                    className={({ isActive }) =>
                        `flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-[14px] ${isActive || (item.path.endsWith("advanced") && location.pathname.includes("/admin/data/")) ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]" : "text-[var(--muted)] hover:bg-[var(--surface-2)]"}`
                    }
                >
                    <Icon size={19} />
                    {item.label}
                </NavLink>
            ))}
        </nav>
    );
    const profile = (showLogout = false) => (
        <div className="shrink-0 space-y-1 border-t border-[var(--line)] p-3">
            <SidebarAccountLink onClick={close} />
            {showLogout && <SidebarLogoutButton />}
        </div>
    );
    const menuTrigger = (
        <button
            ref={menuButton}
            type="button"
            aria-label="Mở menu quản trị"
            aria-haspopup="dialog"
            className="aw-button"
            onClick={open}
        >
            <Menu size={21} />
        </button>
    );
    return (
        <>
            <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[var(--line)] bg-[var(--surface)] lg:flex">
                <div className="flex h-20 shrink-0 items-center border-b border-[var(--line)] px-6">
                    <SidebarBrand />
                </div>
                {navigation}
                {profile(true)}
            </aside>
            {isProfile ? (
                <ProfileHeader className="lg:hidden" actions={menuTrigger} />
            ) : (
                <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4 lg:hidden">
                <div className="flex min-w-0 items-center gap-3">
                    <SidebarBrand withTagline={false} />
                    <span className="flex items-center gap-1 text-xs font-semibold text-[var(--brand-text)]">
                        <ShieldCheck size={14} />
                        Quản trị
                    </span>
                </div>
                {menuTrigger}
                </header>
            )}
            <dialog
                ref={drawer}
                aria-label="Menu quản trị"
                className="aw-nav-dialog"
                onClose={() => {
                    document.body.style.overflow = previousOverflow.current;
                    menuButton.current?.focus();
                }}
                onClick={(event) => {
                    if (event.target === drawer.current) close();
                }}
            >
                <div className="flex h-full flex-col bg-[var(--surface)]">
                    <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--line)] px-4">
                        <SidebarBrand />
                        <button
                            type="button"
                            className="aw-button"
                            aria-label="Đóng menu"
                            onClick={close}
                        >
                            <X size={20} />
                        </button>
                    </div>
                    {navigation}
                    {profile()}
                </div>
            </dialog>
        </>
    );
}
