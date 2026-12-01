import { Suspense } from "react";
import { Outlet, useMatch } from "react-router-dom";

import AdminSidebar from "@/components/layout/admin/AdminSidebar.jsx";
import "@/features/admin/admin.css";

const AdminLayout = () => {
    const isProfile = useMatch("/admin/profile/*");
    return (
        <div className={`app-canvas flex flex-col ${isProfile ? "h-dvh min-h-0 overflow-hidden" : "min-h-dvh"}`}>
            <AdminSidebar />

            <main className={`min-w-0 flex-1 lg:ml-64 ${isProfile ? "min-h-0 overflow-hidden" : ""}`}>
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

export default AdminLayout;
