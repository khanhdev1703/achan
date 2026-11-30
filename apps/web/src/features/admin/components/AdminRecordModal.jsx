import { useEffect, useMemo, useState } from "react";
import { Trash2, X } from "lucide-react";

import adminApi from "@/features/admin/api.js";
import appToast from "@/lib/toast.js";

import {
    buildCreateTemplate,
    formatDateTimeVN,
    parseJsonObject,
    pickEditableDocument,
    prettyJson,
    requiredCreateFields,
} from "@/features/admin/document.js";

const inputClass = [
    "min-h-11 w-full",
    "rounded-button border border-[var(--line)]",
    "bg-[var(--surface)] px-3 py-2.5",
    "text-sm text-[var(--ink)]",
    "outline-none transition-colors",
    "focus:border-[var(--brand)]",
].join(" ");

const AdminRecordModal = ({
    table,
    row,
    startInDelete = false,
    onClose,
    onSaved,
    onCreated,
    onDeleted,
}) => {
    const isCreate = !row;

    const [docText, setDocText] = useState(() =>
        prettyJson(
            isCreate
                ? buildCreateTemplate(table)
                : pickEditableDocument(table, row)
        )
    );
    const [password, setPassword] = useState("");
    const [refOptions, setRefOptions] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [confirmDelete, setConfirmDelete] = useState(
        Boolean(startInDelete)
    );
    const [deleting, setDeleting] = useState(false);

    const parsed = useMemo(
        () => parseJsonObject(docText),
        [docText]
    );

    const refFields = useMemo(
        () => table.fields.filter((field) => field.type === "ref"),
        [table]
    );

    const requiredFields = useMemo(
        () => requiredCreateFields(table),
        [table]
    );

    useEffect(() => {
        const refTables = [
            ...new Set(refFields.map((field) => field.refTable)),
        ];

        let active = true;

        Promise.all(
            refTables.map((refTable) =>
                adminApi
                    .getOptions(refTable)
                    .then((items) => [refTable, items])
            )
        )
            .then((entries) => {
                if (active) {
                    setRefOptions(Object.fromEntries(entries));
                }
            })
            .catch(() => {
                if (active) {
                    setRefOptions({});
                }
            });

        return () => {
            active = false;
        };
    }, [refFields]);

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === "Escape" && !submitting && !deleting) {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [onClose, submitting, deleting]);

    const handleSubmit = async (event) => {
        event.preventDefault();

        const result = parseJsonObject(docText);

        if (!result.ok) {
            setError(result.error);
            return;
        }

        const payload = { ...result.value };

        if (isCreate && table.key === "user") {
            if (password.length < 6) {
                setError(
                    "Mật khẩu phải có ít nhất 6 ký tự."
                );
                return;
            }

            payload.password = password;
        }

        setSubmitting(true);
        setError("");

        try {
            if (isCreate) {
                const created = await adminApi.createRow(
                    table.key,
                    payload
                );

                appToast.success("Đã tạo document.");
                onCreated(created);
            } else {
                const updated = await adminApi.updateRow(
                    table.key,
                    row.id,
                    payload
                );

                appToast.success("Đã lưu document.");
                onSaved(updated);
            }
        } catch (requestError) {
            const message =
                requestError?.response?.data?.message ||
                (isCreate
                    ? "Không thể tạo document."
                    : "Không thể lưu document.");

            setError(message);
            appToast.error(message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        setError("");

        try {
            await adminApi.deleteRow(table.key, row.id);
            appToast.success("Đã xoá document.");
            onDeleted();
        } catch (requestError) {
            const message =
                requestError?.response?.data?.message ||
                "Không thể xoá document.";

            setError(message);
            appToast.error(message);
            setDeleting(false);
        }
    };

    const applyReference = (key, value) => {
        const result = parseJsonObject(docText);

        if (!result.ok) {
            setError(result.error);
            return;
        }

        const next = { ...result.value };

        if (value) {
            next[key] = value;
        } else {
            delete next[key];
        }

        setDocText(prettyJson(next));
        setError("");
    };

    const currentReferenceValue = (key) => {
        if (!parsed.ok) {
            return "";
        }

        return parsed.value[key] ?? "";
    };

    const systemDate = (key) => {
        return formatDateTimeVN(row?.[key]);
    };

    return (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
            <button
                type="button"
                aria-label="Đóng"
                onClick={onClose}
                className="absolute inset-0 bg-[var(--solid)]/40"
            />

            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-document-title"
                className={[
                    "relative z-10 flex max-h-[92dvh] w-full flex-col",
                    "overflow-hidden rounded-t-2xl bg-[var(--surface)]",
                    "shadow-2xl sm:max-w-2xl sm:rounded-2xl",
                ].join(" ")}
            >
                <div className="flex items-start gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                            {table.label} · JSON
                        </p>

                        <h2
                            id="admin-document-title"
                            className="mt-0.5 truncate text-base font-semibold text-[var(--ink)]"
                        >
                            {isCreate
                                ? "Thêm document"
                                : "Sửa document"}
                        </h2>

                        <p className="mt-0.5 truncate font-mono text-[12px] text-[var(--muted)]">
                            {isCreate ? table.key : row.id}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className={[
                            "flex h-11 w-11 shrink-0 items-center justify-center",
                            "rounded-full text-[var(--muted)]",
                            "transition-colors hover:bg-[var(--surface-2)]",
                            "hover:text-[var(--ink)]",
                        ].join(" ")}
                    >
                        <X size={20} strokeWidth={2} />
                    </button>
                </div>

                <form
                    id="admin-document-form"
                    onSubmit={handleSubmit}
                    className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
                >
                    {error && (
                        <p
                            role="alert"
                            className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-[13px] font-medium text-[var(--danger)]"
                        >
                            {error}
                        </p>
                    )}

                    {isCreate && requiredFields.length > 0 && (
                        <p className="rounded-xl border border-[var(--line)] bg-[var(--surface-3)] px-3 py-2 text-[12px] leading-5 text-[var(--muted)]">
                            <span className="font-semibold text-[var(--ink-2)]">
                                Trường bắt buộc:
                            </span>{" "}
                            {requiredFields
                                .map((field) => field.label)
                                .join(", ")}
                        </p>
                    )}

                    <div>
                        <label
                            htmlFor="admin-document-json"
                            className="mb-1 block text-[13px] font-medium text-[var(--ink-2)]"
                        >
                            Document (JSON)
                        </label>

                        <textarea
                            id="admin-document-json"
                            value={docText}
                            onChange={(event) =>
                                setDocText(event.target.value)
                            }
                            spellCheck={false}
                            autoCapitalize="off"
                            autoCorrect="off"
                            rows={12}
                            className={[
                                "min-h-[220px] w-full rounded-button",
                                "border border-[var(--line)]",
                                "bg-[var(--surface-3)] px-3 py-2.5",
                                "font-mono text-[12px] leading-5",
                                "text-[var(--ink)]",
                                "outline-none transition-colors",
                                "focus:border-[var(--brand)]",
                            ].join(" ")}
                        />

                        <p className="mt-1 text-[12px] leading-5 text-[var(--muted)]">
                            Chỉ ghi được các trường có trong schema.
                            Trường <span className="font-mono">_id</span>,{" "}
                            <span className="font-mono">createdAt</span>,{" "}
                            <span className="font-mono">updatedAt</span> do
                            hệ thống quản lý.
                        </p>
                    </div>

                    {isCreate && table.key === "user" && (
                        <div>
                            <label
                                htmlFor="admin-document-password"
                                className="mb-1 block text-[13px] font-medium text-[var(--ink-2)]"
                            >
                                Mật khẩu
                            </label>

                            <input
                                id="admin-document-password"
                                type="password"
                                autoComplete="new-password"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                className={inputClass}
                            />

                            <p className="mt-1 text-[12px] text-[var(--muted)]">
                                Mật khẩu được băm trước khi lưu.
                            </p>
                        </div>
                    )}

                    {refFields.length > 0 && (
                        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-3)] p-3">
                            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                                Tham chiếu
                            </p>

                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {refFields.map((field) => {
                                    const items =
                                        refOptions[field.refTable];
                                    const current =
                                        currentReferenceValue(
                                            field.key
                                        );
                                    const currentMissing =
                                        current &&
                                        items &&
                                        !items.some(
                                            (item) =>
                                                item.id === current
                                        );

                                    return (
                                        <label
                                            key={field.key}
                                            className="block"
                                        >
                                            <span className="mb-1 block text-[12px] text-[var(--muted)]">
                                                {field.label} (
                                                {field.key})
                                            </span>

                                            <select
                                                value={current}
                                                disabled={!parsed.ok || !items}
                                                onChange={(event) =>
                                                    applyReference(
                                                        field.key,
                                                        event.target.value
                                                    )
                                                }
                                                className={inputClass}
                                            >
                                                <option value="">
                                                    {items
                                                        ? "— Không đặt —"
                                                        : "Đang tải…"}
                                                </option>

                                                {currentMissing && (
                                                    <option value={current}>
                                                        {row?._refs?.[
                                                            field.key
                                                        ] || current}
                                                    </option>
                                                )}

                                                {(items || []).map(
                                                    (item) => (
                                                        <option
                                                            key={item.id}
                                                            value={item.id}
                                                        >
                                                            {item.label}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </label>
                                    );
                                })}
                            </div>

                            {!parsed.ok && (
                                <p className="mt-2 text-[12px] text-[var(--danger)]">
                                    Sửa JSON hợp lệ để dùng chọn
                                    tham chiếu.
                                </p>
                            )}
                        </div>
                    )}

                    {!isCreate && (
                        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-3)] p-3">
                            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                                Trường hệ thống
                            </p>

                            <dl className="mt-2 space-y-1.5 text-[12px]">
                                <div className="flex flex-wrap gap-x-2">
                                    <dt className="min-w-24 text-[var(--muted)]">
                                        _id
                                    </dt>

                                    <dd className="break-all font-mono text-[var(--ink-2)]">
                                        {row.id}
                                    </dd>
                                </div>

                                {table.fields.some(
                                    (field) =>
                                        field.key === "createdAt"
                                ) && (
                                    <div className="flex flex-wrap gap-x-2">
                                        <dt className="min-w-24 text-[var(--muted)]">
                                            createdAt
                                        </dt>

                                        <dd className="text-[var(--ink-2)]">
                                            {systemDate("createdAt")}
                                        </dd>
                                    </div>
                                )}

                                {table.fields.some(
                                    (field) =>
                                        field.key === "updatedAt"
                                ) && (
                                    <div className="flex flex-wrap gap-x-2">
                                        <dt className="min-w-24 text-[var(--muted)]">
                                            updatedAt
                                        </dt>

                                        <dd className="text-[var(--ink-2)]">
                                            {systemDate("updatedAt")}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        </div>
                    )}
                </form>

                <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:px-5">
                    {confirmDelete ? (
                        <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] p-3">
                            <p className="text-[13px] font-semibold text-[var(--danger)]">
                                Xoá vĩnh viễn document này?
                            </p>

                            <p className="mt-1 text-[12px] leading-5 text-[var(--ink-2)]">
                                Document bị xoá khỏi cơ sở dữ liệu
                                và không thể hoàn tác.
                            </p>

                            <div className="mt-2 flex gap-2">
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={deleting}
                                    className={[
                                        "min-h-11 flex-1 rounded-button",
                                        "bg-[var(--danger-solid)] px-3",
                                        "text-sm font-semibold text-white",
                                        "transition-opacity hover:opacity-90",
                                        "disabled:opacity-60",
                                    ].join(" ")}
                                >
                                    {deleting
                                        ? "Đang xoá…"
                                        : "Xoá vĩnh viễn"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setConfirmDelete(false)
                                    }
                                    disabled={deleting}
                                    className={[
                                        "min-h-11 flex-1 rounded-button",
                                        "border border-[var(--line)]",
                                        "bg-[var(--surface)] px-3",
                                        "text-sm font-medium text-[var(--ink)]",
                                        "transition-colors hover:bg-[var(--surface-2)]",
                                    ].join(" ")}
                                >
                                    Giữ lại
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            {!isCreate && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setConfirmDelete(true)
                                    }
                                    className={[
                                        "flex min-h-11 items-center gap-1.5",
                                        "rounded-button border border-[var(--line)]",
                                        "px-3 text-[13px] font-medium",
                                        "text-[var(--danger)]",
                                        "transition-colors hover:bg-[var(--danger-soft)]",
                                    ].join(" ")}
                                >
                                    <Trash2 size={16} strokeWidth={1.9} />

                                    <span className="hidden sm:inline">
                                        Xoá
                                    </span>
                                </button>
                            )}

                            <div className="ml-auto flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    disabled={submitting}
                                    className={[
                                        "min-h-11 rounded-button px-3",
                                        "text-sm font-medium text-[var(--muted)]",
                                        "transition-colors hover:bg-[var(--surface-2)]",
                                    ].join(" ")}
                                >
                                    Huỷ
                                </button>

                                <button
                                    type="submit"
                                    form="admin-document-form"
                                    disabled={submitting}
                                    className={[
                                        "min-h-11 rounded-button px-4",
                                        "bg-[var(--brand-solid)]",
                                        "text-sm font-semibold text-white",
                                        "shadow-sm shadow-[var(--ring)]",
                                        "transition-colors hover:bg-[var(--brand-solid-hover)]",
                                        "disabled:opacity-60",
                                    ].join(" ")}
                                >
                                    {submitting
                                        ? "Đang lưu…"
                                        : isCreate
                                          ? "Tạo document"
                                          : "Lưu document"}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminRecordModal;
