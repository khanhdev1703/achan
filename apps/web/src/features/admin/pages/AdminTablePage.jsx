import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ChevronLeft,
    ChevronRight,
    Copy,
    Database,
    Filter,
    Pencil,
    Plus,
    Trash2,
    X,
} from "lucide-react";

import adminApi from "@/features/admin/api.js";
import appToast from "@/lib/toast.js";

import AdminRecordModal from "@/features/admin/components/AdminRecordModal.jsx";

import {
    parseJsonObject,
    prettyJson,
} from "@/features/admin/document.js";

let tablesCache = null;

const fetchTables = () => {
    if (!tablesCache) {
        tablesCache = adminApi.getTables();

        tablesCache.catch(() => {
            tablesCache = null;
        });
    }

    return tablesCache;
};

const rawDocument = (row) => {
    const document = { ...row };
    delete document._refs;

    return document;
};

const filterExample = (table) => {
    const field = table?.fields.find(
        (item) =>
            !item.readOnly &&
            item.type !== "id" &&
            item.type !== "password"
    );

    if (!field) {
        return "{}";
    }

    if (field.type === "bool") {
        return `{"${field.key}": true}`;
    }

    if (field.type === "enum") {
        return `{"${field.key}": "${field.options?.[0]?.value ?? ""}"}`;
    }

    if (field.type === "int") {
        return `{"${field.key}": 0}`;
    }

    return `{"${field.key}": "..."}`;
};

const formatDocumentValue = (value) => {
    if (value === null) {
        return "null";
    }

    if (typeof value === "string") {
        return JSON.stringify(value);
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
};

const documentValueClass = (value) => {
    if (value === null) {
        return "text-[var(--muted)]";
    }

    if (typeof value === "string") {
        return "text-[var(--success)]";
    }

    if (typeof value === "boolean") {
        return "text-[var(--brand-text)]";
    }

    return "text-[var(--ink-2)]";
};

const schemaTypeLabel = (field) => {
    if (field.type === "ref") {
        return field.refLabel
            ? `ref → ${field.refLabel}`
            : "ref";
    }

    const labels = {
        text: "string",
        textarea: "string",
        int: "int",
        bool: "boolean",
        date: "date",
        enum: "enum",
        json: "json",
        id: "id",
    };

    return labels[field.type] || field.type;
};

const TypeBadges = ({ types }) => {
    if (!types.length) {
        return (
            <span className="text-[12px] text-[var(--muted)]">
                Không có trong mẫu
            </span>
        );
    }

    return (
        <div className="flex flex-wrap gap-1">
            {types.map((item) => (
                <span
                    key={item.type}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[12px] text-[var(--ink-2)]"
                >
                    <span className="font-mono">{item.type}</span>

                    <span className="text-[var(--muted)]">
                        {item.count}
                    </span>
                </span>
            ))}
        </div>
    );
};

const CardAction = ({
    label,
    danger = false,
    onClick,
    children,
}) => {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={[
                "flex h-11 w-11 items-center justify-center",
                "rounded-full transition-colors",
                danger
                    ? "text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    : "text-[var(--muted)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]",
            ].join(" ")}
        >
            {children}
        </button>
    );
};

const RowsSkeleton = () => {
    return (
        <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
                <div
                    key={index}
                    className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                >
                    <div className="border-b border-[var(--line)] px-3 py-2">
                        <div className="h-3.5 w-40 rounded bg-[var(--surface-2)]" />
                    </div>

                    <div className="space-y-1.5 p-3">
                        <div className="h-3 w-2/3 rounded bg-[var(--surface-2)]" />
                        <div className="h-3 w-1/2 rounded bg-[var(--surface-2)]" />
                        <div className="h-3 w-3/5 rounded bg-[var(--surface-2)]" />
                    </div>
                </div>
            ))}
        </div>
    );
};

const AdminTableBrowser = ({ tableKey }) => {
    const [tables, setTables] = useState([]);
    const [metaLoading, setMetaLoading] = useState(true);
    const [metaError, setMetaError] = useState("");

    const [tab, setTab] = useState("documents");

    const [rows, setRows] = useState(null);
    const [rowsLoading, setRowsLoading] = useState(true);
    const [rowsError, setRowsError] = useState("");

    const [schema, setSchema] = useState(null);
    const [schemaLoading, setSchemaLoading] = useState(false);
    const [schemaError, setSchemaError] = useState("");
    const [schemaReloadKey, setSchemaReloadKey] = useState(0);

    const [filterText, setFilterText] = useState("");
    const [filter, setFilter] = useState("");
    const [filterError, setFilterError] = useState("");
    const [sort, setSort] = useState("");
    const [order, setOrder] = useState("desc");

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [reloadKey, setReloadKey] = useState(0);

    const [editing, setEditing] = useState(null);
    const [creating, setCreating] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const table = useMemo(
        () => tables.find((item) => item.key === tableKey) || null,
        [tables, tableKey]
    );

    const sortableFields = useMemo(() => {
        if (!table) {
            return [];
        }

        return table.fields.filter(
            (field) => field.type !== "json" && !field.createOnly
        );
    }, [table]);

    const defaultSort = useMemo(() => {
        if (!table) {
            return "id";
        }

        return (
            ["createdAt", "issuedAt", "id"].find((key) =>
                table.fields.some((field) => field.key === key)
            ) || "id"
        );
    }, [table]);

    useEffect(() => {
        let active = true;

        const loadTables = async () => {
            try {
                const data = await fetchTables();

                if (active) {
                    setTables(data);
                }
            } catch (requestError) {
                if (active) {
                    setMetaError(
                        requestError?.response?.data?.message ||
                            "Không thể tải danh sách collection."
                    );
                }
            } finally {
                if (active) {
                    setMetaLoading(false);
                }
            }
        };

        loadTables();

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!table) {
            return undefined;
        }

        let active = true;

        const loadRows = async () => {
            setRowsLoading(true);
            setRowsError("");

            try {
                const data = await adminApi.getRows(table.key, {
                    page,
                    limit,
                    filter: filter || undefined,
                    sort: sort || undefined,
                    order,
                });

                if (active) {
                    setRows(data);
                }
            } catch (requestError) {
                if (active) {
                    setRowsError(
                        requestError?.response?.data?.message ||
                            "Không thể tải document."
                    );
                }
            } finally {
                if (active) {
                    setRowsLoading(false);
                }
            }
        };

        loadRows();

        return () => {
            active = false;
        };
    }, [table, page, limit, filter, sort, order, reloadKey]);

    useEffect(() => {
        if (!table || tab !== "schema") {
            return undefined;
        }

        let active = true;

        const loadSchema = async () => {
            setSchemaLoading(true);
            setSchemaError("");

            try {
                const data = await adminApi.getSchema(table.key);

                if (active) {
                    setSchema(data);
                }
            } catch (requestError) {
                if (active) {
                    setSchemaError(
                        requestError?.response?.data?.message ||
                            "Không thể phân tích schema."
                    );
                }
            } finally {
                if (active) {
                    setSchemaLoading(false);
                }
            }
        };

        loadSchema();

        return () => {
            active = false;
        };
    }, [table, tab, schemaReloadKey]);

    const handleFilter = (event) => {
        event.preventDefault();

        const text = filterText.trim();

        if (!text) {
            setFilter("");
            setFilterError("");
            setPage(1);
            return;
        }

        const parsed = parseJsonObject(text);

        if (!parsed.ok) {
            setFilterError(parsed.error);
            return;
        }

        setFilterError("");
        setFilter(text);
        setPage(1);
    };

    const handleClearFilter = () => {
        setFilterText("");
        setFilter("");
        setFilterError("");
        setPage(1);
    };

    const handleRetryRows = () => {
        setReloadKey((value) => value + 1);
    };

    const handleCopy = async (row) => {
        try {
            await navigator.clipboard.writeText(
                prettyJson(rawDocument(row))
            );
            appToast.success("Đã sao chép document.");
        } catch {
            appToast.error("Không sao chép được document.");
        }
    };

    const handleSaved = (updated) => {
        setRows((previous) => {
            if (!previous) {
                return previous;
            }

            return {
                ...previous,
                items: previous.items.map((item) =>
                    item.id === updated.id ? updated : item
                ),
            };
        });

        setEditing(null);
        setDeleteTarget(null);
    };

    const handleCreated = () => {
        setCreating(false);
        setPage(1);
        setReloadKey((value) => value + 1);
    };

    const handleDeleted = () => {
        setEditing(null);
        setDeleteTarget(null);

        if (rows && rows.items.length === 1 && page > 1) {
            setPage((value) => value - 1);
            return;
        }

        setReloadKey((value) => value + 1);
    };

    if (metaLoading) {
        return (
            <div className="min-h-dvh bg-[var(--surface-3)]">
                <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
                    <RowsSkeleton />
                </div>
            </div>
        );
    }

    if (metaError || !table) {
        return (
            <div className="min-h-dvh bg-[var(--surface-3)]">
                <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
                        <Database
                            size={28}
                            className="text-[var(--muted)]"
                        />

                        <p className="mt-3 text-sm font-medium text-[var(--muted)]">
                            {metaError ||
                                "Collection không tồn tại."}
                        </p>

                        <Link
                            to="/admin"
                            className="mt-4 rounded-button border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-3)]"
                        >
                            Về tổng quan
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-dvh bg-[var(--surface-3)]">
            <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
                <Link
                    to="/admin"
                    className="mb-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--brand-text)]"
                >
                    <ChevronLeft size={16} />
                    Tổng quan
                </Link>

                <div className="page-band mb-3 rounded-xl border border-[var(--line)] p-3 sm:rounded-2xl sm:p-4">
                    <div className="flex items-start gap-3">
                        <span className="brand-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                            <Database size={19} strokeWidth={2} />
                        </span>

                        <div className="min-w-0 flex-1">
                            <h1 className="text-lg font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
                                {table.label}
                            </h1>

                            <p className="mt-0.5 text-[13px] leading-5 text-[var(--muted)] sm:text-sm">
                                {table.description}
                            </p>

                            <p className="mt-1 font-mono text-[12px] text-[var(--muted)]">
                                {table.key} ·{" "}
                                {rows ? rows.total : "…"} document ·{" "}
                                {schema
                                    ? schema.fields.length
                                    : table.fields.filter(
                                          (field) =>
                                              !field.createOnly
                                      ).length}{" "}
                                field
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setTab("documents");
                                setCreating(true);
                            }}
                            className={[
                                "inline-flex h-11 shrink-0 items-center gap-1.5",
                                "rounded-button px-3 sm:px-4",
                                "bg-[var(--brand-solid)]",
                                "text-sm font-semibold text-white",
                                "shadow-sm shadow-[var(--ring)]",
                                "transition-colors hover:bg-[var(--brand-solid-hover)]",
                            ].join(" ")}
                        >
                            <Plus size={17} strokeWidth={2.2} />

                            <span className="hidden sm:inline">
                                Thêm document
                            </span>
                            <span className="sm:hidden">Thêm</span>
                        </button>
                    </div>
                </div>

                <div
                    role="tablist"
                    aria-label="Chế độ xem collection"
                    className="mb-3 flex gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 sm:w-fit"
                >
                    {[
                        {
                            id: "documents",
                            label: "Documents",
                            count: rows?.total,
                        },
                        {
                            id: "schema",
                            label: "Schema",
                            count: schema?.fields.length,
                        },
                    ].map((item) => {
                        const active = tab === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setTab(item.id)}
                                className={[
                                    "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5",
                                    "rounded-lg px-4 text-sm transition-colors",
                                    "sm:flex-none",
                                    active
                                        ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]"
                                        : "font-medium text-[var(--muted)] hover:bg-[var(--surface-2)]",
                                ].join(" ")}
                            >
                                {item.label}

                                {item.count !== undefined && (
                                    <span
                                        className={[
                                            "rounded-full px-1.5 text-[12px] font-semibold",
                                            active
                                                ? "bg-[var(--surface)] text-[var(--brand-text)]"
                                                : "bg-[var(--surface-2)] text-[var(--muted)]",
                                        ].join(" ")}
                                    >
                                        {item.count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {tab === "documents" && (
                    <>
                        <div className="mb-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
                            <form
                                onSubmit={handleFilter}
                                className="flex flex-col gap-2"
                            >
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <div className="relative flex-1">
                                        <Filter
                                            size={17}
                                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                        />

                                        <input
                                            value={filterText}
                                            onChange={(event) =>
                                                setFilterText(
                                                    event.target.value
                                                )
                                            }
                                            placeholder={filterExample(
                                                table
                                            )}
                                            aria-label={`Lọc ${table.label} bằng JSON`}
                                            spellCheck={false}
                                            autoCapitalize="off"
                                            autoCorrect="off"
                                            className={[
                                                "min-h-11 w-full rounded-button",
                                                "border border-[var(--line)]",
                                                "bg-[var(--surface-3)] py-2.5 pl-9 pr-12",
                                                "font-mono text-[12px]",
                                                "text-[var(--ink)]",
                                                "outline-none transition-colors",
                                                "focus:border-[var(--brand)]",
                                            ].join(" ")}
                                        />

                                        {filterText && (
                                            <button
                                                type="button"
                                                onClick={
                                                    handleClearFilter
                                                }
                                                aria-label="Xoá bộ lọc"
                                                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)]"
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex gap-2">
                                        <button
                                            type="submit"
                                            className={[
                                                "min-h-11 flex-1 rounded-button",
                                                "bg-[var(--brand-solid)] px-4",
                                                "text-sm font-semibold text-white",
                                                "shadow-sm shadow-[var(--ring)]",
                                                "transition-colors hover:bg-[var(--brand-solid-hover)]",
                                            ].join(" ")}
                                        >
                                            Áp dụng
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleClearFilter}
                                            className={[
                                                "min-h-11 rounded-button",
                                                "border border-[var(--line)] px-3",
                                                "text-sm font-medium text-[var(--ink)]",
                                                "transition-colors hover:bg-[var(--surface-2)]",
                                            ].join(" ")}
                                        >
                                            Xoá lọc
                                        </button>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--muted)]">
                                    <span>Sắp xếp</span>

                                    <select
                                        value={sort || defaultSort}
                                        onChange={(event) => {
                                            setSort(
                                                event.target.value
                                            );
                                            setPage(1);
                                        }}
                                        aria-label="Sắp xếp theo trường"
                                        className="min-h-11 rounded-button border border-[var(--line)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                                    >
                                        {sortableFields.map((field) => (
                                            <option
                                                key={field.key}
                                                value={field.key}
                                            >
                                                {field.label}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={order}
                                        onChange={(event) => {
                                            setOrder(
                                                event.target.value
                                            );
                                            setPage(1);
                                        }}
                                        aria-label="Thứ tự sắp xếp"
                                        className="min-h-11 rounded-button border border-[var(--line)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                                    >
                                        <option value="desc">
                                            Giảm dần
                                        </option>
                                        <option value="asc">
                                            Tăng dần
                                        </option>
                                    </select>

                                    <span className="hidden sm:inline">
                                        · $eq, $ne, $in, $gt, $lt,
                                        $contains, $exists
                                    </span>
                                </div>

                                {filterError && (
                                    <p
                                        role="alert"
                                        className="text-[12px] font-medium text-[var(--danger)]"
                                    >
                                        {filterError}
                                    </p>
                                )}
                            </form>
                        </div>

                        {rowsLoading && <RowsSkeleton />}

                        {!rowsLoading && rowsError && (
                            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
                                <p className="text-sm font-medium text-[var(--muted)]">
                                    {rowsError}
                                </p>

                                <button
                                    type="button"
                                    onClick={handleRetryRows}
                                    className="mt-4 rounded-button border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-3)]"
                                >
                                    Thử lại
                                </button>
                            </div>
                        )}

                        {!rowsLoading &&
                            !rowsError &&
                            rows &&
                            rows.total === 0 && (
                                <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
                                    <Database
                                        size={28}
                                        className="mx-auto text-[var(--muted)]"
                                    />

                                    <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                                        {filter
                                            ? "Không có document khớp bộ lọc"
                                            : "Collection trống"}
                                    </p>

                                    <p className="mt-1 text-[13px] text-[var(--muted)]">
                                        {filter
                                            ? "Thử bộ lọc khác hoặc xoá bộ lọc."
                                            : "Bấm “Thêm document” để tạo document đầu tiên."}
                                    </p>

                                    {filter && (
                                        <button
                                            type="button"
                                            onClick={
                                                handleClearFilter
                                            }
                                            className="mt-3 rounded-button border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-3)]"
                                        >
                                            Xoá bộ lọc
                                        </button>
                                    )}
                                </div>
                            )}

                        {!rowsLoading &&
                            !rowsError &&
                            rows &&
                            rows.total > 0 && (
                                <>
                                    <div className="space-y-2">
                                        {rows.items.map((row) => {
                                            const refNotes =
                                                table.fields.filter(
                                                    (field) =>
                                                        field.type ===
                                                            "ref" &&
                                                        row._refs?.[
                                                            field.key
                                                        ]
                                                );

                                            return (
                                                <article
                                                    key={row.id}
                                                    className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xs"
                                                >
                                                    <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-1.5">
                                                        <p
                                                            className="min-w-0 flex-1 truncate font-mono text-[12px] text-[var(--muted)]"
                                                            title={row.id}
                                                        >
                                                            {row.id}
                                                        </p>

                                                        <div className="flex items-center">
                                                            <CardAction
                                                                label="Sao chép JSON"
                                                                onClick={() =>
                                                                    handleCopy(
                                                                        row
                                                                    )
                                                                }
                                                            >
                                                                <Copy
                                                                    size={
                                                                        16
                                                                    }
                                                                    strokeWidth={
                                                                        1.9
                                                                    }
                                                                />
                                                            </CardAction>

                                                            <CardAction
                                                                label="Sửa document"
                                                                onClick={() =>
                                                                    setEditing(
                                                                        row
                                                                    )
                                                                }
                                                            >
                                                                <Pencil
                                                                    size={
                                                                        16
                                                                    }
                                                                    strokeWidth={
                                                                        1.9
                                                                    }
                                                                />
                                                            </CardAction>

                                                            <CardAction
                                                                label="Xoá document"
                                                                danger
                                                                onClick={() =>
                                                                    setDeleteTarget(
                                                                        row
                                                                    )
                                                                }
                                                            >
                                                                <Trash2
                                                                    size={
                                                                        16
                                                                    }
                                                                    strokeWidth={
                                                                        1.9
                                                                    }
                                                                />
                                                            </CardAction>
                                                        </div>
                                                    </div>

                                                    <div className="max-h-[280px] overflow-auto bg-[var(--surface-3)] py-1">
                                                        {Object.entries(
                                                            rawDocument(
                                                                row
                                                            )
                                                        ).map(
                                                            ([
                                                                key,
                                                                value,
                                                            ]) => (
                                                                <div
                                                                    key={
                                                                        key
                                                                    }
                                                                    className="flex items-start gap-3 px-3 py-0.5"
                                                                >
                                                                    <span
                                                                        className="w-28 shrink-0 break-all font-mono text-[12px] font-medium text-[var(--brand-text)] sm:w-40"
                                                                        title={
                                                                            key
                                                                        }
                                                                    >
                                                                        {
                                                                            key
                                                                        }
                                                                    </span>

                                                                    <span
                                                                        className={[
                                                                            "min-w-0 flex-1 break-all whitespace-pre-wrap font-mono text-[12px]",
                                                                            documentValueClass(
                                                                                value
                                                                            ),
                                                                        ].join(
                                                                            " "
                                                                        )}
                                                                    >
                                                                        {formatDocumentValue(
                                                                            value
                                                                        )}
                                                                    </span>
                                                                </div>
                                                            )
                                                        )}
                                                    </div>

                                                    {refNotes.length >
                                                        0 && (
                                                        <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--line)] px-3 py-2 text-[12px] text-[var(--muted)]">
                                                            {refNotes.map(
                                                                (
                                                                    field
                                                                ) => (
                                                                    <span
                                                                        key={
                                                                            field.key
                                                                        }
                                                                        className="min-w-0"
                                                                    >
                                                                        <span className="text-[var(--muted)]">
                                                                            {
                                                                                field.label
                                                                            }
                                                                            :
                                                                        </span>{" "}
                                                                        <span className="font-medium text-[var(--ink-2)]">
                                                                            {
                                                                                row
                                                                                    ._refs[
                                                                                    field
                                                                                        .key
                                                                                ]
                                                                            }
                                                                        </span>
                                                                    </span>
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </article>
                                            );
                                        })}
                                    </div>

                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
                                        <div className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
                                            <span className="hidden sm:inline">
                                                Hiển thị
                                            </span>

                                            <select
                                                value={limit}
                                                onChange={(event) => {
                                                    setLimit(
                                                        Number(
                                                            event.target
                                                                .value
                                                        )
                                                    );
                                                    setPage(1);
                                                }}
                                                aria-label="Số document mỗi trang"
                                                className="min-h-11 rounded-button border border-[var(--line)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                                            >
                                                {[10, 20, 50, 100].map(
                                                    (size) => (
                                                        <option
                                                            key={size}
                                                            value={size}
                                                        >
                                                            {size}
                                                        </option>
                                                    )
                                                )}
                                            </select>

                                            <span>mỗi trang</span>
                                        </div>

                                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPage((value) =>
                                                        Math.max(
                                                            1,
                                                            value - 1
                                                        )
                                                    )
                                                }
                                                disabled={page <= 1}
                                                aria-label="Trang trước"
                                                className="flex h-11 w-11 items-center justify-center rounded-button border border-[var(--line)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-40"
                                            >
                                                <ChevronLeft
                                                    size={16}
                                                />
                                            </button>

                                            <span className="px-1">
                                                Trang {rows.page} /{" "}
                                                {rows.totalPages}
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPage((value) =>
                                                        Math.min(
                                                            rows.totalPages,
                                                            value + 1
                                                        )
                                                    )
                                                }
                                                disabled={
                                                    page >=
                                                    rows.totalPages
                                                }
                                                aria-label="Trang sau"
                                                className="flex h-11 w-11 items-center justify-center rounded-button border border-[var(--line)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-40"
                                            >
                                                <ChevronRight size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                    </>
                )}

                {tab === "schema" && (
                    <>
                        {schemaLoading && <RowsSkeleton />}

                        {!schemaLoading && schemaError && (
                            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
                                <p className="text-sm font-medium text-[var(--muted)]">
                                    {schemaError}
                                </p>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setSchemaReloadKey(
                                            (value) => value + 1
                                        )
                                    }
                                    className="mt-4 rounded-button border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-3)]"
                                >
                                    Thử lại
                                </button>
                            </div>
                        )}

                        {!schemaLoading && !schemaError && schema && (
                            <>
                                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-[13px]">
                                    <span className="font-semibold text-[var(--ink)]">
                                        {schema.fields.length} field
                                    </span>

                                    <span className="text-[var(--muted)]">
                                        · phân tích{" "}
                                        {schema.sampled}/
                                        {schema.total} document
                                    </span>
                                </div>

                                {schema.sampled === 0 && (
                                    <p className="mb-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[13px] text-[var(--muted)]">
                                        Collection chưa có document
                                        để phân tích; bảng dưới đây
                                        là field khai báo trong
                                        schema.
                                    </p>
                                )}

                                <div className="hidden overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] md:block">
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[760px] border-collapse text-left">
                                            <thead className="bg-[var(--surface-3)]">
                                                <tr>
                                                    {[
                                                        "Field",
                                                        "Nhãn",
                                                        "Kiểu schema",
                                                        "Dữ liệu quan sát",
                                                        "Hiện diện",
                                                    ].map(
                                                        (label) => (
                                                            <th
                                                                key={
                                                                    label
                                                                }
                                                                scope="col"
                                                                className="whitespace-nowrap px-3 py-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]"
                                                            >
                                                                {label}
                                                            </th>
                                                        )
                                                    )}
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {schema.fields.map(
                                                    (field) => (
                                                        <tr
                                                            key={
                                                                field.key
                                                            }
                                                            className="border-t border-[var(--line)]"
                                                        >
                                                            <td className="px-3 py-2.5 align-top">
                                                                <span className="break-all font-mono text-[12px] font-medium text-[var(--brand-text)]">
                                                                    {
                                                                        field.key
                                                                    }
                                                                </span>
                                                            </td>

                                                            <td className="px-3 py-2.5 align-top">
                                                                <span className="text-[13px] text-[var(--ink)]">
                                                                    {
                                                                        field.label
                                                                    }
                                                                </span>

                                                                {field.required && (
                                                                    <span className="ml-1 rounded-full bg-[var(--surface-2)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--muted)]">
                                                                        bắt
                                                                        buộc
                                                                    </span>
                                                                )}
                                                            </td>

                                                            <td className="px-3 py-2.5 align-top">
                                                                <span className="font-mono text-[12px] text-[var(--ink-2)]">
                                                                    {schemaTypeLabel(
                                                                        field
                                                                    )}
                                                                </span>
                                                            </td>

                                                            <td className="px-3 py-2.5 align-top">
                                                                <TypeBadges
                                                                    types={
                                                                        field.types
                                                                    }
                                                                />
                                                            </td>

                                                            <td className="whitespace-nowrap px-3 py-2.5 align-top text-[12px] text-[var(--muted)]">
                                                                {
                                                                    field.present
                                                                }
                                                                /
                                                                {
                                                                    schema.sampled
                                                                }{" "}
                                                                (
                                                                {
                                                                    field.percentage
                                                                }
                                                                %)
                                                            </td>
                                                        </tr>
                                                    )
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="space-y-2 md:hidden">
                                    {schema.fields.map((field) => (
                                        <div
                                            key={field.key}
                                            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
                                        >
                                            <div className="flex flex-wrap items-baseline gap-2">
                                                <p className="min-w-0 flex-1 break-all font-mono text-[13px] font-semibold text-[var(--brand-text)]">
                                                    {field.key}
                                                </p>

                                                <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[12px] text-[var(--muted)]">
                                                    {field.label}
                                                </span>
                                            </div>

                                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                {field.required && (
                                                    <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[12px] font-semibold text-[var(--danger)]">
                                                        Bắt buộc
                                                    </span>
                                                )}

                                                {field.refLabel && (
                                                    <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[12px] font-medium text-[var(--brand-text)]">
                                                        Tham chiếu{" "}
                                                        {
                                                            field.refLabel
                                                        }
                                                    </span>
                                                )}
                                            </div>

                                            <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1.5 text-[12px]">
                                                <dt className="text-[var(--muted)]">
                                                    Kiểu
                                                </dt>
                                                <dd className="font-mono text-[var(--ink-2)]">
                                                    {schemaTypeLabel(
                                                        field
                                                    )}
                                                </dd>

                                                <dt className="text-[var(--muted)]">
                                                    Dữ liệu
                                                </dt>
                                                <dd>
                                                    <TypeBadges
                                                        types={
                                                            field.types
                                                        }
                                                    />
                                                </dd>

                                                <dt className="text-[var(--muted)]">
                                                    Hiện diện
                                                </dt>
                                                <dd className="text-[var(--ink-2)]">
                                                    {field.present}/
                                                    {schema.sampled} (
                                                    {
                                                        field.percentage
                                                    }
                                                    %)
                                                </dd>
                                            </dl>
                                        </div>
                                    ))}
                                </div>

                                {schema.unknownFields.length > 0 && (
                                    <div className="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-3">
                                        <p className="text-[13px] font-semibold text-[var(--ink)]">
                                            Field ngoài schema (
                                            {
                                                schema.unknownFields
                                                    .length
                                            }
                                            )
                                        </p>

                                        <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                                            Có trong dữ liệu nhưng
                                            không khai báo trong Prisma.
                                        </p>

                                        <div className="mt-2 space-y-2">
                                            {schema.unknownFields.map(
                                                (field) => (
                                                    <div
                                                        key={field.key}
                                                        className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface-3)] px-3 py-2"
                                                    >
                                                        <span className="break-all font-mono text-[12px] font-medium text-[var(--brand-text)]">
                                                            {field.key}
                                                        </span>

                                                        <TypeBadges
                                                            types={
                                                                field.types
                                                            }
                                                        />

                                                        <span className="ml-auto text-[12px] text-[var(--muted)]">
                                                            {
                                                                field.percentage
                                                            }
                                                            %
                                                        </span>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}
            </div>

            {creating && (
                <AdminRecordModal
                    table={table}
                    row={null}
                    onClose={() => setCreating(false)}
                    onCreated={handleCreated}
                />
            )}

            {editing && (
                <AdminRecordModal
                    table={table}
                    row={editing}
                    onClose={() => setEditing(null)}
                    onSaved={handleSaved}
                    onDeleted={handleDeleted}
                />
            )}

            {deleteTarget && (
                <AdminRecordModal
                    table={table}
                    row={deleteTarget}
                    startInDelete
                    onClose={() => setDeleteTarget(null)}
                    onSaved={handleSaved}
                    onDeleted={handleDeleted}
                />
            )}
        </div>
    );
};

const AdminTablePage = () => {
    const { tableKey } = useParams();

    return (
        <AdminTableBrowser
            key={tableKey}
            tableKey={tableKey}
        />
    );
};

export default AdminTablePage;
