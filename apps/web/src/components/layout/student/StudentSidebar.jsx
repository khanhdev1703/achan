import { NavLink } from "react-router-dom";
import { RefreshCw, Trophy } from "lucide-react";
import SidebarAccountLink from "@/components/layout/SidebarAccountLink.jsx";
import SidebarLogoutButton from "@/components/layout/SidebarLogoutButton.jsx";

import SidebarBrand from "@/components/ui/SidebarBrand.jsx";
import useNotificationStore from "@/stores/notificationStore";
import studentMenuItems from "@/components/layout/student/studentMenuItems.js";

// Keep upcoming destinations out of the mobile navigation until they have pages.
const sidebarItems = [
    ...studentMenuItems.slice(0, 2),
    { label: "Ôn tập", icon: RefreshCw, upcoming: true },
    { label: "Thành tích", icon: Trophy, upcoming: true },
    ...studentMenuItems.slice(2).filter((item) => item.path !== "/student/profile"),
];

const StudentSidebar = () => {
    const unreadCount = useNotificationStore(
        (state) => state.unreadCount
    );

    return (
        <aside
            className={[
                "fixed inset-y-0 left-0 z-40",
                "hidden lg:flex",
                "h-dvh w-64 flex-col",
                "border-r border-[var(--line)]",
                "bg-[var(--surface)]",
            ].join(" ")}
        >
            <div className="flex h-16 shrink-0 items-center border-b border-[var(--line)] px-3.5">
                <SidebarBrand />
            </div>

            <nav
                aria-label="Điều hướng chính"
                className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5"
            >
                <div className="space-y-1">
                    {sidebarItems.map((item) => {
                        const Icon = item.icon;

                        if (item.upcoming) {
                            return (
                                <div
                                    key={item.label}
                                    aria-disabled="true"
                                    title={`${item.label} — Sắp có`}
                                    className="flex min-h-11 cursor-default items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium text-[var(--muted)]"
                                >
                                    <Icon size={18} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                                    <span>{item.label}</span>
                                    <span className="ml-auto whitespace-nowrap rounded-md bg-[var(--surface-2)] px-1.5 py-1 text-[12px] font-medium">Sắp có</span>
                                </div>
                            );
                        }

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.end}
                                className={({ isActive }) =>
                                    [
                                        "group relative flex min-h-11 items-center gap-2.5",
                                        "rounded-lg px-3 py-2",
                                        "text-[13px] font-medium transition-colors duration-150",
                                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]",
                                        isActive
                                            ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]"
                                            : "text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--brand-text)]",
                                    ].join(" ")
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className={[
                                                "absolute left-0 top-1/2",
                                                "-translate-y-1/2",
                                                "h-7 w-1",
                                                "rounded-full",
                                                isActive
                                                    ? "bg-[var(--brand-solid)]"
                                                    : "opacity-0",
                                            ].join(" ")}
                                        />

                                        <Icon
                                            size={18}
                                            aria-hidden="true"
                                            strokeWidth={
                                                isActive
                                                    ? 2.1
                                                    : 1.8
                                            }
                                            className={
                                                isActive
                                                    ? "text-[var(--brand-text)]"
                                                    : "text-[var(--muted)] group-hover:text-[var(--brand-text)]"
                                            }
                                        />

                                        <span>
                                            {item.label}
                                        </span>

                                        {item.showBadge &&
                                            unreadCount > 0 && (
                                                <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--brand-solid)]">
                                                    <span className="sr-only">{unreadCount} thông báo chưa đọc</span>
                                                </span>
                                            )}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </div>
            </nav>

            <div className="shrink-0 space-y-1 border-t border-[var(--line)] px-3.5 pb-2.5 pt-2">
                <SidebarAccountLink />
                <SidebarLogoutButton />
            </div>
        </aside>
    );
};

export default StudentSidebar;
