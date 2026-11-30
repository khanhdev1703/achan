import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

import "@/styles/index.css";
import StudentCourseCard from "@/features/courses/components/StudentCourseCard.jsx";

const day = 24 * 60 * 60 * 1000;
const expiredAt = new Date(Date.now() - 5 * day).toISOString();
const activeAt = new Date(Date.now() + 20 * day).toISOString();

const enrollment = {
    id: "enrollment",
    course: {
        id: "course",
        title: "Tiếng Lào giao tiếp cho người mới",
        status: true,
        thumbnail: null,
        completedLessons: 2,
        totalLessons: 6,
    },
};

const Demo = () => (
    <div className="min-h-dvh bg-[var(--surface-3)] px-4 py-5">
        <h1 className="text-[18px] font-semibold text-[var(--ink)]">
            Card khóa học của học sinh
        </h1>

        <p className="mt-4 text-[13px] font-medium text-[var(--muted)]">
            Đã hết hạn — học sinh không còn nút gia hạn
        </p>
        <div className="mt-2 grid gap-4 xl:grid-cols-2">
            <StudentCourseCard enrollment={{ ...enrollment, expiresAt: expiredAt }} />
        </div>

        <p className="mt-6 text-[13px] font-medium text-[var(--muted)]">
            Đang học
        </p>
        <div className="mt-2 grid gap-4 xl:grid-cols-2">
            <StudentCourseCard enrollment={{ ...enrollment, expiresAt: activeAt }} />
        </div>
    </div>
);

createRoot(document.getElementById("root")).render(
    <MemoryRouter>
        <Demo />
    </MemoryRouter>
);
