import { Suspense } from "react";
import { Outlet, useMatch } from "react-router-dom";

import TeacherSidebar from "@/components/layout/teacher/TeacherSidebar.jsx";

import useNotificationPolling from "@/features/notifications/hooks/useNotificationPolling.js";
import useNotificationStream from "@/features/notifications/hooks/useNotificationStream.js";
import useTeacherRequests from "@/features/enrollments/hooks/useTeacherRequests.js";

const TeacherLayout = () => {
    const isProfile = useMatch("/teacher/profile/*");
    useNotificationPolling();
    useNotificationStream();
    useTeacherRequests();
    return (
        <div className={`app-canvas flex flex-col ${isProfile ? "h-dvh min-h-0 overflow-hidden" : "min-h-dvh"}`}>
            <TeacherSidebar />

            <main
                className={[
                    // Mobile
                    isProfile ? "min-h-0 min-w-0 flex-1 overflow-hidden" : "flex-1",

                    // Desktop
                    "lg:ml-64",
                    "lg:pt-0",
                ].join(" ")}
            >
                <Suspense
                    fallback={
                        <div
                            aria-busy="true"
                            aria-label="Đang tải nội dung"
                            className="p-4 sm:p-6"
                        >
                            <div className="h-7 w-44 rounded-lg bg-[var(--surface-2)]" />
                            <div className="mt-2 h-4 w-64 rounded bg-[var(--surface-2)]" />
                            <div className="mt-6 h-40 rounded-2xl bg-[var(--surface-2)]" />
                        </div>
                    }
                >
                    <Outlet />
                </Suspense>
            </main>
        </div>
    );
};

export default TeacherLayout;
