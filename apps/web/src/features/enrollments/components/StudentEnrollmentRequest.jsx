import FullCourseContact from "@/features/enrollments/components/FullCourseContact.jsx";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import enrollmentApi from "@/features/enrollments/api.js";

const buttonClass =
    "inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 lg:w-auto lg:whitespace-nowrap";

export default function StudentEnrollmentRequest({ courseId, isOpen, onAccessChange }) {
    const navigate = useNavigate();
    const [status, setStatus] = useState(null);
    const [error, setError] = useState(false);
    const load = useCallback(async () => {
        try {
            const response = await enrollmentApi.getRequestStatus(courseId);
            setStatus(response.data);
            setError(false);
            onAccessChange(
                Boolean(
                    response.data.enrollment &&
                    new Date(response.data.enrollment.expiresAt) > new Date(),
                ),
            );
        } catch {
            setError(true);
        }
    }, [courseId, onAccessChange]);
    useEffect(() => {
        const initial = setTimeout(load, 0);
        const timer = setInterval(load, 30000);
        window.addEventListener("focus", load);
        return () => {
            clearTimeout(initial);
            clearInterval(timer);
            window.removeEventListener("focus", load);
        };
    }, [load]);

    const enrollment = status?.enrollment;
    const active = enrollment && new Date(enrollment.expiresAt) > new Date();
    return (
        <div className="lg:flex lg:shrink-0 lg:items-center lg:gap-3" aria-label="Quyền học khóa học">
            <div data-explore-tour="access" className="fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom))] z-40 border-t border-[var(--line)] bg-[var(--surface)]/95 px-3 py-1 backdrop-blur-sm lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
                <div className="mx-auto flex max-w-6xl items-center gap-3">
                    {active && isOpen ? (
                        <button
                            type="button"
                            className={buttonClass}
                            onClick={() => navigate(`/student/courses/${courseId}`)}
                        >
                            Vào học
                        </button>
                    ) : enrollment ? (
                        <p className="text-[13px] leading-5 text-[var(--muted)]">
                            {active
                                ? "Khóa học đang tạm đóng."
                                : "Khóa học đã hết hạn. Nhờ giáo viên gia hạn nếu bạn muốn học tiếp."}
                        </p>
                    ) : (
                        <div className="w-full text-center lg:max-w-xs lg:text-left">
                            <p className="text-sm font-semibold leading-5 text-[var(--ink)]">
                                <FullCourseContact />
                            </p>
                            {error && <button type="button" onClick={load} className="min-h-11 px-3 text-sm font-medium text-[var(--brand-text)]">Tải lại trạng thái</button>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
