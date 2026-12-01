import { Suspense, useRef } from "react";
import { Outlet } from "react-router-dom";
import ScrollToTop from "@/components/ui/ScrollToTop.jsx";
import Loading from "@/components/ui/Loading.jsx";
import useAuthStore from "@/stores/authStore";
import ProfileHeader from "./ProfileHeader.jsx";

export default function ProfileLayout() {
    const role = useAuthStore((state) => state.user?.role);
    const contentRef = useRef(null);

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--surface-3)]">
            <ProfileHeader className={role === "STUDENT" ? "" : "hidden lg:block"} />
            <ScrollToTop scrollRef={contentRef} />
            <div ref={contentRef} data-profile-scroll role="region" aria-label="Nội dung hồ sơ" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand)]">
                <Suspense fallback={<Loading text="Đang tải hồ sơ..." />}>
                    <Outlet />
                </Suspense>
            </div>
        </div>
    );
}
