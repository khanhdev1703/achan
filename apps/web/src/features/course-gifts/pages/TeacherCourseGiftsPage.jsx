import { useEffect, useRef, useState } from "react";
import { FileText, Gift, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { useParams } from "react-router-dom";
import appToast from "@/lib/toast.js";
import courseGiftApi from "../api.js";
import TeacherGiftDialog from "../components/TeacherGiftDialog.jsx";

const actionClass = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold transition-colors hover:bg-[var(--surface-2)]";
const successMessages = {
    add: "Đã công bố quà tặng.",
    edit: "Đã lưu thay đổi.",
    remove: "Đã xóa quà tặng.",
    stop: "Đã ngừng tặng cho học viên mới.",
};

export default function TeacherCourseGiftsPage() {
    const { courseId } = useParams();
    return <GiftList key={courseId} courseId={courseId} />;
}

function GiftList({ courseId }) {
    const [gifts, setGifts] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [reload, setReload] = useState(0);
    const [dialog, setDialog] = useState(null);
    const addRef = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        courseGiftApi.manage(courseId, controller.signal)
            .then((items) => {
                if (!controller.signal.aborted) setGifts(items);
            })
            .catch(() => { if (!controller.signal.aborted) setLoadError(true); });
        return () => controller.abort();
    }, [courseId, reload]);

    function saved(result) {
        const { kind, gift } = dialog;
        setGifts((items) => {
            if (kind === "add") return [result, ...items.filter((item) => item.id !== result.id)];
            if (kind === "remove") return items.filter((item) => item.id !== gift.id);
            return items.map((item) => {
                if (item.id !== gift.id) return item;
                return kind === "edit" ? result : { ...item, closedAt: new Date().toISOString() };
            });
        });
        setDialog(null);
        if (kind === "remove") addRef.current?.focus();
        appToast.success(successMessages[kind]);
    }

    return (
        <section className="mx-auto max-w-5xl min-w-0 px-4 py-4 sm:px-5 sm:py-5" aria-labelledby="teacher-gifts-title">
            <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
                <h2 id="teacher-gifts-title" className="min-w-0 text-lg font-bold text-[var(--ink)]">Quà tặng khóa học</h2>
                <button
                    ref={addRef}
                    type="button"
                    disabled={!gifts}
                    onClick={() => setDialog({ kind: "add" })}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3 text-sm font-semibold text-[var(--on-brand)] disabled:opacity-60"
                >
                    <Plus size={17} aria-hidden="true" /> Thêm quà
                </button>
            </div>

            {loadError ? (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                    <p role="alert" className="text-sm text-[var(--danger)]">Chưa thể tải danh sách quà.</p>
                    <button type="button" className={`${actionClass} mt-1 text-[var(--brand-text)]`} onClick={() => { setLoadError(false); setReload((value) => value + 1); }}>Thử lại</button>
                </div>
            ) : !gifts ? (
                <p role="status" className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">Đang tải quà tặng…</p>
            ) : !gifts.length ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-8 text-center">
                    <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-text)]"><Gift size={21} aria-hidden="true" /></span>
                    <p className="text-sm text-[var(--muted)]">Khóa học chưa có quà tặng.</p>
                </div>
            ) : (
                <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                    {gifts.map((gift) => {
                        const Icon = gift.type === "FILE" ? FileText : gift.type === "LINK" ? Link2 : Gift;
                        const typeLabel = gift.type === "FILE" ? gift.details.format || "Tệp" : gift.type === "LINK" ? "Liên kết" : "Quà tặng";
                        return (
                            <li key={gift.id} className="min-w-0 p-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:px-4">
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-text)]">
                                        <Icon size={19} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-bold leading-5 text-[var(--ink)] [overflow-wrap:anywhere]">{gift.name}</h3>
                                        <p className="mt-1 text-sm leading-5 text-[var(--muted)]">
                                            {typeLabel} · {gift.recipientCount} học viên đã nhận
                                            {gift.closedAt && " · Đã ngừng tặng"}
                                        </p>
                                        {gift.description && <p className="mt-1 text-sm leading-5 text-[var(--muted)] [overflow-wrap:anywhere]">{gift.description}</p>}
                                    </div>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-x-1 sm:mt-0 sm:shrink-0">
                                    <button type="button" aria-label={`Sửa ${gift.name}`} onClick={() => setDialog({ kind: "edit", gift })} className={`${actionClass} text-[var(--brand-text)]`}>
                                        <Pencil size={16} aria-hidden="true" /> Sửa
                                    </button>
                                    <button type="button" aria-label={`Xóa ${gift.name}`} onClick={() => setDialog({ kind: "remove", gift })} className={`${actionClass} text-[var(--danger)]`}>
                                        <Trash2 size={16} aria-hidden="true" /> Xóa
                                    </button>
                                    {!gift.closedAt && (
                                        <button type="button" aria-label={`Ngừng tặng ${gift.name}`} onClick={() => setDialog({ kind: "stop", gift })} className={`${actionClass} text-[var(--muted)]`}>Ngừng tặng</button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
            {dialog && <TeacherGiftDialog courseId={courseId} {...dialog} onClose={() => setDialog(null)} onSaved={saved} />}
        </section>
    );
}
