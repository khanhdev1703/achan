import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import lessonApi from "@/features/lessons/api.js";
import appToast from "@/lib/toast.js";

export default function DeleteLessonDialog({ lesson, onClose, onDeleted }) {
    const dialogRef = useRef(null);
    const pendingRef = useRef(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    const handleDelete = async () => {
        if (pendingRef.current) return;
        pendingRef.current = true;
        setDeleting(true);
        setError("");
        try {
            await lessonApi.delete(lesson.id);
        } catch (error) {
            setError(error?.response?.data?.message || "Không thể xóa bài học. Vui lòng thử lại.");
            pendingRef.current = false;
            setDeleting(false);
            return;
        }
        appToast.success("Đã xóa bài học.");
        onDeleted(lesson);
    };

    return createPortal(
        <dialog
            ref={dialogRef}
            aria-labelledby="delete-lesson-title"
            aria-describedby="delete-lesson-description"
            aria-busy={deleting}
            onCancel={(event) => {
                event.preventDefault();
                if (!pendingRef.current) onClose();
            }}
            className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)] shadow-xl backdrop:bg-black/50"
        >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
                <Trash2 size={21} aria-hidden="true" />
            </div>
            <h2 id="delete-lesson-title" className="text-lg font-semibold">Xóa bài học?</h2>
            <p className="mt-2 break-words text-sm font-semibold">{lesson.title}</p>
            <p id="delete-lesson-description" className="mt-2 text-sm leading-6 text-[var(--muted)]">
                Bài học, video, tài liệu, câu hỏi và tiến độ học của bài sẽ bị xóa vĩnh viễn. Bạn không thể hoàn tác thao tác này.
            </p>
            {error && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button type="button" autoFocus disabled={deleting} onClick={onClose}
                    className="min-h-11 rounded-full border border-[var(--line)] px-5 text-sm font-medium hover:bg-[var(--surface-2)] disabled:opacity-50">
                    Hủy
                </button>
                <button type="button" disabled={deleting} onClick={handleDelete}
                    className="min-h-11 rounded-full bg-[var(--danger-solid)] px-5 text-sm font-semibold text-white disabled:opacity-50">
                    {deleting ? "Đang xóa..." : "Xóa bài học"}
                </button>
            </div>
        </dialog>,
        document.body,
    );
}
