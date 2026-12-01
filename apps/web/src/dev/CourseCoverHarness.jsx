import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

import "@/styles/index.css";
import CourseCard from "@/features/courses/components/CourseCard.jsx";
import CourseThumbnail from "@/features/courses/components/CourseThumbnail.jsx";
import StudentCourseCard from "@/features/courses/components/StudentCourseCard.jsx";

const broken = "https://example.invalid/khong-ton-tai.jpg";
const activeAt = new Date(Date.now() + 20 * 86_400_000).toISOString();

const course = {
    id: "course",
    title: "Ngữ pháp tiếng Lào nâng cao",
    status: true,
    price: 599000,
    durationMonths: 12,
    lessonCount: 2,
    enrollmentCount: 18,
};

const Demo = () => (
    <div className="min-h-dvh bg-[var(--bg)] px-4 py-5">
        <h1 className="text-[18px] font-semibold text-[var(--ink)]">
            Ảnh khoá học khi thiếu ảnh hoặc ảnh lỗi
        </h1>

        <p className="mt-4 text-[13px] font-medium text-[var(--muted)]">
            Chưa có ảnh (thumbnail = null)
        </p>
        <div className="mt-2 max-w-sm overflow-hidden rounded-card border border-[var(--line)] bg-[var(--surface)] shadow-card">
            <div className="relative aspect-[16/9] overflow-hidden bg-[var(--bg)]">
                <CourseThumbnail
                    src={null}
                    alt=""
                    className="h-full w-full object-cover"
                />
            </div>
            <div className="p-card-padding text-[15px] font-semibold text-[var(--ink)]">
                {course.title}
            </div>
        </div>

        <p className="mt-6 text-[13px] font-medium text-[var(--muted)]">
            Ảnh bị lỗi (URL không tải được)
        </p>
        <div className="mt-2 max-w-sm overflow-hidden rounded-card border border-[var(--line)] bg-[var(--surface)] shadow-card">
            <div className="relative aspect-[16/9] overflow-hidden bg-[var(--bg)]">
                <CourseThumbnail
                    src={broken}
                    alt={course.title}
                    className="h-full w-full object-cover"
                />
            </div>
            <div className="p-card-padding text-[15px] font-semibold text-[var(--ink)]">
                {course.title}
            </div>
        </div>

        {[
            { label: "Chưa có ảnh", thumbnail: null },
            { label: "Ảnh lỗi", thumbnail: broken },
            { label: "Tạm khoá, chưa có ảnh", thumbnail: null, status: false },
            { label: "Hết hạn, chưa có ảnh", thumbnail: null, expiresAt: "2020-01-01T00:00:00Z" },
        ].map(({ label, thumbnail, status = true, expiresAt = activeAt }) => (
            <section key={label}>
                <p className="mt-6 text-[13px] font-medium text-[var(--muted)]">
                    Card học sinh — {label}
                </p>
                <div className="mt-2 grid gap-4">
                    <StudentCourseCard
                        enrollment={{
                            id: label,
                            course: { ...course, status, totalLessons: 6, completedLessons: 2, thumbnail },
                            expiresAt,
                        }}
                    />
                </div>
            </section>
        ))}

        <p className="mt-6 text-[13px] font-medium text-[var(--muted)]">
            Card giáo viên — chưa có ảnh
        </p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <CourseCard course={{ ...course, thumbnail: null }} />
        </div>
    </div>
);

createRoot(document.getElementById("root")).render(
    <MemoryRouter>
        <Demo />
    </MemoryRouter>
);
