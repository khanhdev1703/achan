import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    BookOpen,
    Database,
    ShieldCheck,
    Users,
} from "lucide-react";

import adminApi from "@/features/admin/api.js";

const StatTile = ({ icon: Icon, label, value }) => {
    return (
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-xs">
            <span className="brand-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                <Icon size={18} strokeWidth={1.9} />
            </span>

            <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                    {label}
                </p>

                <p className="text-lg font-bold leading-6 text-[var(--ink)]">
                    {value}
                </p>
            </div>
        </div>
    );
};

const AdminDashboardPage = () => {
    const [overview, setOverview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let active = true;

        const loadOverview = async () => {
            try {
                const data = await adminApi.getOverview();

                if (active) {
                    setOverview(data);
                }
            } catch (requestError) {
                if (active) {
                    setError(
                        requestError?.response?.data?.message ||
                            "Không thể tải tổng quan dữ liệu."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadOverview();

        return () => {
            active = false;
        };
    }, [reloadKey]);

    const groups = useMemo(() => {
        if (!overview) {
            return [];
        }

        const map = new Map();

        overview.tables.forEach((table) => {
            if (!map.has(table.group)) {
                map.set(table.group, []);
            }

            map.get(table.group).push(table);
        });

        return [...map.entries()].map(([group, tables]) => ({
            group,
            tables,
        }));
    }, [overview]);

    const countOf = (key) => {
        return (
            overview?.tables.find((table) => table.key === key)
                ?.count ?? 0
        );
    };

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setReloadKey((value) => value + 1);
    };

    const summary = loading
        ? "Đang tải…"
        : error
          ? "Không tải được dữ liệu"
          : `${overview?.total ?? 0} document trong ${overview?.tables.length ?? 0} collection`;

    return (
        <div className="min-h-dvh bg-[var(--surface-3)]">
            <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
                <div className="page-band mb-4 flex items-center gap-3 rounded-xl border border-[var(--line)] p-3 sm:mb-5 sm:rounded-2xl sm:p-4">
                    <span className="brand-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                        <ShieldCheck size={19} strokeWidth={2} />
                    </span>

                    <div className="min-w-0 flex-1">
                        <h1 className="text-lg font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
                            Quản trị dữ liệu
                        </h1>

                        <p className="mt-0.5 truncate text-[13px] text-[var(--muted)] sm:text-sm">
                            {summary}
                        </p>
                    </div>
                </div>

                {loading && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {Array.from({ length: 4 }).map(
                                (_, index) => (
                                    <div
                                        key={index}
                                        className="h-[66px] rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                                    />
                                )
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                            {Array.from({ length: 6 }).map(
                                (_, index) => (
                                    <div
                                        key={index}
                                        className="h-[72px] rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                                    />
                                )
                            )}
                        </div>
                    </div>
                )}

                {!loading && error && (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
                        <p className="text-sm font-medium text-[var(--muted)]">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={handleRetry}
                            className={[
                                "mt-4 rounded-button",
                                "border border-[var(--line)]",
                                "bg-[var(--surface)] px-4 py-2.5",
                                "text-sm font-medium text-[var(--ink)]",
                                "transition-colors hover:bg-[var(--surface-3)]",
                            ].join(" ")}
                        >
                            Thử lại
                        </button>
                    </div>
                )}

                {!loading && !error && overview && (
                    <>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <StatTile
                                icon={Database}
                                label="Tổng document"
                                value={overview.total}
                            />
                            <StatTile
                                icon={Users}
                                label="Người dùng"
                                value={countOf("user")}
                            />
                            <StatTile
                                icon={BookOpen}
                                label="Khóa học"
                                value={countOf("course")}
                            />
                            <StatTile
                                icon={ShieldCheck}
                                label="Collection"
                                value={overview.tables.length}
                            />
                        </div>

                        {groups.map(({ group, tables }) => (
                            <section
                                key={group}
                                className="mt-5 first:mt-4"
                            >
                                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                                    <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                                        {group}
                                    </h2>

                                    <span className="text-[12px] text-[var(--muted)]">
                                        {tables.length} collection
                                    </span>
                                </div>

                                <div
                                    className={[
                                        "grid grid-cols-1 gap-2.5 sm:grid-cols-2",
                                        tables.length === 4
                                            ? "xl:grid-cols-4"
                                            : "xl:grid-cols-3",
                                    ].join(" ")}
                                >
                                    {tables.map((table) => (
                                        <Link
                                            key={table.key}
                                            to={`/admin/data/${table.key}`}
                                            className={[
                                                "group flex min-h-[72px] items-start gap-3",
                                                "rounded-2xl border border-[var(--line)]",
                                                "bg-[var(--surface)] p-3",
                                                "shadow-xs",
                                                "transition-colors",
                                                "hover:border-[var(--brand)]/40",
                                                "hover:bg-[var(--brand-tint)]",
                                            ].join(" ")}
                                        >
                                            <span className="brand-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                                                <Database
                                                    size={16}
                                                    strokeWidth={1.9}
                                                />
                                            </span>

                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center justify-between gap-2">
                                                    <span className="truncate text-[14px] font-semibold text-[var(--ink)]">
                                                        {table.label}
                                                    </span>

                                                    <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[12px] font-semibold text-[var(--muted)] group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand-text)]">
                                                        {table.count}
                                                    </span>
                                                </span>

                                                <span className="mt-0.5 line-clamp-2 block text-[12px] leading-5 text-[var(--muted)]">
                                                    {table.description}
                                                </span>
                                            </span>
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </>
                )}
            </div>
        </div>
    );
};

export default AdminDashboardPage;
