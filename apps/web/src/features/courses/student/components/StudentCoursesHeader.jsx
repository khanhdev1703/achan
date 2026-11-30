import { Bell, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";

import useNotificationStore from "@/stores/notificationStore.js";

const StudentCoursesHeader = () => {
    const unreadCount = useNotificationStore((state) => state.unreadCount);

    return (
        <header className="sticky top-0 z-30 h-14 bg-[var(--bg)]/95 backdrop-blur-md lg:h-16">
            <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="brand-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                        <BookOpen size={20} strokeWidth={1.9} />
                    </span>

                    <h1 className="truncate text-[16px] font-bold leading-tight tracking-tight text-[var(--ink)] sm:text-[18px] lg:text-[20px]">
                        Học tập
                    </h1>
                </div>

                <Link
                    to="/student/notifications"
                    aria-label={unreadCount > 0 ? `Mở thông báo (${unreadCount} chưa đọc)` : "Mở thông báo"}
                    title="Thông báo"
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] shadow-xs transition-colors hover:border-[var(--brand)]/40 hover:bg-[var(--brand-tint)] hover:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                >
                    <Bell size={21} strokeWidth={1.7} aria-hidden="true" />
                    {unreadCount > 0 && (
                        <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--brand-solid)] ring-2 ring-[var(--surface)]" />
                    )}
                </Link>
            </div>
        </header>
    );
};

export default StudentCoursesHeader;
