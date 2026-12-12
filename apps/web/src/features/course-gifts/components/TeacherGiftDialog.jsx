import { useId, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import courseGiftApi from "../api.js";

const fieldClass = "min-h-11 w-full min-w-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)]";
const actionClass = "min-h-11 rounded-lg px-2 py-2 text-sm font-semibold disabled:opacity-60";
const titles = {
    add: "Thêm quà tặng",
    edit: "Sửa quà tặng",
    remove: "Xóa quà tặng",
    stop: "Ngừng tặng",
};
const submitLabels = {
    add: "Công bố quà",
    edit: "Lưu thay đổi",
    remove: "Xóa quà",
    stop: "Ngừng tặng",
};

export default function TeacherGiftDialog({ courseId, kind, gift, onClose, onSaved }) {
    const dialogRef = useRef(null);
    const titleRef = useRef(null);
    const titleId = useId();
    const publishKey = useRef(null);
    const [type, setType] = useState(gift?.type ?? "FILE");
    const [filename, setFilename] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const editing = kind === "edit";
    const fields = kind === "add" || editing;
    const currentFilename = gift?.type === "FILE" ? gift.details.filename : "";

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        titleRef.current?.focus({ preventScroll: true });
        return () => dialog.close();
    }, []);

    function close() {
        if (busy) return;
        dialogRef.current.close();
        onClose();
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        if (data.get("file")?.size > 20 * 1024 * 1024) {
            setError("Tệp quà tặng tối đa 20 MB.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            let result;
            if (kind === "add") {
                publishKey.current ??= crypto.randomUUID();
                data.set("publishKey", publishKey.current);
                result = await courseGiftApi.publish(courseId, data);
            } else if (editing) {
                result = await courseGiftApi.update(courseId, gift.id, data);
            } else if (kind === "stop") {
                await courseGiftApi.stop(courseId, gift.id);
            } else {
                await courseGiftApi.remove(courseId, gift.id);
            }
            dialogRef.current?.close();
            onSaved(result);
        } catch (err) {
            setError(err?.response?.data?.message || "Chưa thể lưu thay đổi. Vui lòng thử lại.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => { event.preventDefault(); close(); }}
            onClick={(event) => { if (event.target === event.currentTarget) close(); }}
            className="fixed inset-0 m-auto h-fit max-h-none w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/45"
        >
            <form onSubmit={submit} onChange={() => { publishKey.current = null; }} className="flex max-h-[calc(100dvh-1.5rem-2px)] min-w-0 flex-col">
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-1.5 sm:px-5">
                    <h2 ref={titleRef} id={titleId} tabIndex={-1} className="font-bold outline-none">{titles[kind]}</h2>
                    <button type="button" onClick={close} disabled={busy} aria-label="Đóng" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-60">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>
                <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:px-5">
                    {fields ? (
                        <fieldset disabled={busy} className="min-w-0 space-y-3">
                            <label className="block space-y-1.5 text-sm font-semibold">
                                Tên quà tặng
                                <input name="name" defaultValue={gift?.name} required maxLength={120} className={fieldClass} />
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold">
                                Mô tả <span className="font-normal text-[var(--muted)]">(không bắt buộc)</span>
                                <textarea name="description" defaultValue={gift?.description ?? ""} rows={2} maxLength={300} className={fieldClass} />
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold">
                                Loại quà
                                <select name="type" value={type} onChange={(event) => { setType(event.target.value); setFilename(""); }} className={fieldClass}>
                                    <option value="FILE">Tệp</option>
                                    <option value="LINK">Liên kết</option>
                                </select>
                            </label>
                            {type === "FILE" ? (
                                <label className="block space-y-1.5 text-sm font-semibold">
                                    Tệp quà tặng <span className="font-normal text-[var(--muted)]">(tối đa 20 MB)</span>
                                    <span className={`${fieldClass} relative flex flex-wrap items-center gap-x-3 gap-y-1 focus-within:outline-2 focus-within:outline-[var(--brand-solid)]`}>
                                        <input
                                            name="file"
                                            type="file"
                                            aria-label="Tệp quà tặng"
                                            required={!currentFilename}
                                            onChange={(event) => setFilename(event.target.files[0]?.name ?? "")}
                                            className="absolute -inset-px size-[calc(100%+2px)] cursor-pointer opacity-0"
                                        />
                                        <span aria-hidden="true" className="shrink-0 text-sm font-semibold text-[var(--brand-text)]">
                                            {filename || currentFilename ? "Đổi tệp" : "Chọn tệp"}
                                        </span>
                                        <span className="min-w-0 text-sm font-normal text-[var(--muted)] [overflow-wrap:anywhere]">
                                            {filename || currentFilename || "Chưa chọn tệp"}
                                        </span>
                                    </span>
                                </label>
                            ) : (
                                <label className="block space-y-1.5 text-sm font-semibold">
                                    Địa chỉ liên kết
                                    <input name="url" type="url" defaultValue={gift?.details.url ?? ""} required maxLength={2048} placeholder="https://" className={fieldClass} />
                                </label>
                            )}
                            {editing && gift.recipientCount > 0 && (
                                <p className="text-sm leading-5 text-[var(--muted)]">Học viên đã nhận quà sẽ thấy nội dung mới sau khi lưu.</p>
                            )}
                            {!editing && (
                                <label className="flex min-h-11 items-start gap-3 py-2 text-sm">
                                    <input name="includeCurrent" type="checkbox" value="true" className="mt-0.5 size-5 shrink-0 accent-[var(--brand-solid)]" />
                                    <span className="leading-5">Tặng thêm cho học viên đang học</span>
                                </label>
                            )}
                        </fieldset>
                    ) : (
                        <>
                            <p className="font-semibold [overflow-wrap:anywhere]">{gift.name}</p>
                            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                                {kind === "remove"
                                    ? "Quà sẽ bị xóa khỏi khóa học. Học viên đã nhận cũng sẽ mất quyền mở quà trên Achan."
                                    : "Quà sẽ ngừng cấp cho học viên mới. Học viên đã nhận vẫn mở được quà."}
                            </p>
                        </>
                    )}
                </div>
                <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[var(--line)] px-4 py-2.5 sm:px-5">
                    {error && <p role="alert" className="col-span-2 text-sm leading-5 text-[var(--danger)]">{error}</p>}
                    <button type="button" disabled={busy} onClick={close} className={`${actionClass} border border-[var(--line)] text-[var(--muted)]`}>Hủy</button>
                    <button type="submit" disabled={busy} className={`${actionClass} ${kind === "remove" ? "bg-[var(--danger-solid)] text-[var(--on-danger)]" : "bg-[var(--brand-solid)] text-[var(--on-brand)]"}`}>
                        {busy ? "Đang xử lý…" : submitLabels[kind]}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
