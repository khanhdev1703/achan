import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import enrollmentApi from "@/features/enrollments/api.js";
import appToast from "@/lib/toast.js";

const buttonClass =
    "inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 lg:w-auto lg:whitespace-nowrap";

export default function StudentEnrollmentRequest({ courseId, isOpen, onAccessChange }) {
    const navigate = useNavigate();
    const [status, setStatus] = useState(null);
    const [error, setError] = useState(false);
    const [busy, setBusy] = useState(false);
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

    const request = status?.request;
    const enrollment = status?.enrollment;
    const active = enrollment && new Date(enrollment.expiresAt) > new Date();
    const pending = request?.status === "PENDING";
    const send = async () => {
        if (busy || pending || enrollment) return;
        setBusy(true);
        try {
            const response = await enrollmentApi.submitRequest(courseId, "ENROLL");
            setStatus((current) => ({ ...current, request: response.data }));
            appToast.success("Đã gửi yêu cầu. Vui lòng chờ giáo viên duyệt.");
        } catch (err) {
            appToast.error(
                err?.response?.data?.message || "Không gửi được yêu cầu. Vui lòng thử lại.",
            );
            await load();
        } finally {
            setBusy(false);
        }
    };
    const cancel = async () => {
        if (busy || !pending) return;
        setBusy(true);
        try {
            const response = await enrollmentApi.cancelRequest(request);
            setStatus((current) => ({ ...current, request: response.data }));
            appToast.success(
                request.type === "RENEW" ? "Đã huỷ yêu cầu gia hạn." : "Đã huỷ đăng ký.",
            );
        } catch (err) {
            appToast.error(
                err?.response?.data?.message || "Không huỷ được yêu cầu. Vui lòng thử lại.",
            );
            await load();
        } finally {
            setBusy(false);
        }
    };
    const label = error
        ? "Tải lại trạng thái"
        : !status
          ? "Đang tải..."
          : busy
            ? pending
                ? "Đang huỷ..."
                : "Đang gửi..."
            : pending
              ? request.type === "RENEW"
                  ? "Huỷ yêu cầu gia hạn"
                  : "Huỷ đăng ký"
              : !isOpen
                ? "Khóa học tạm đóng"
                : request?.status === "REJECTED"
                  ? "Đăng ký lại"
                  : "Đăng ký học";
    const requestButton = (
        <button
            type="button"
            className={buttonClass}
            disabled={busy || (!error && (!status || (!pending && !isOpen)))}
            onClick={error ? load : pending ? cancel : send}
        >
            {label}
        </button>
    );
    return (
        <div className="lg:flex lg:shrink-0 lg:items-center lg:gap-3" aria-label="Đăng ký học">
            <div className="fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom))] z-40 border-t border-[var(--line)] bg-[var(--surface)]/95 px-3 py-2.5 backdrop-blur-sm lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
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
                        requestButton
                    )}
                </div>
            </div>
        </div>
    );
}
