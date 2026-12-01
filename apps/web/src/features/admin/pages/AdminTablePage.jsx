import { Link, useParams, useSearchParams } from "react-router-dom";
import {
    Badge,
    DataState,
    Page,
    Pagination,
    SearchBox,
} from "../components/WorkspaceUI.jsx";
import collections from "../adminMenuItems.js";
import { useAdminData } from "../workspace.js";

function TableBrowser({ tableKey }) {
    const [params, setParams] = useSearchParams();
    const state = useAdminData(`tables/${tableKey}?${params.toString()}`, true);
    const table = state.data?.table;
    const update = (key, value) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value) next.set(key, value);
                else next.delete(key);
                if (key !== "page") next.delete("page");
                return next;
            },
            { replace: true },
        );
    return (
        <Page
            title={
                table?.label ||
                collections.find((item) => item.key === tableKey)?.label ||
                "Dữ liệu gốc"
            }
            description={table?.description}
            back={{ href: "/admin/advanced", label: "Dữ liệu nâng cao" }}
        >
            <div className="aw-note flex flex-wrap items-center gap-3">
                <Badge tone="brand">Chỉ xem</Badge>
                <span>
                    Thay đổi tài khoản và khóa học tại các mục quản trị tương
                    ứng.
                </span>
            </div>
            <div className="aw-toolbar">
                <SearchBox
                    value={params.get("q") || ""}
                    onChange={(value) => update("q", value)}
                    placeholder="Tìm kiếm dữ liệu"
                />
                <select
                    className="aw-select sm:max-w-[230px]"
                    aria-label="Sắp xếp dữ liệu"
                    value={params.get("order") || "desc"}
                    onChange={(event) => update("order", event.target.value)}
                >
                    <option value="desc">Mới nhất trước</option>
                    <option value="asc">Cũ nhất trước</option>
                </select>
            </div>
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-stack">
                    {state.data?.items.map((row) => (
                        <article key={row.id} className="aw-panel">
                            <p className="mb-3 break-all font-mono text-xs text-[var(--brand-text)]">
                                {row.id}
                            </p>
                            <dl className="aw-facts">
                                {table.listFields.map((key) => (
                                    <div key={key}>
                                        <dt>
                                            {table.fields.find(
                                                (field) => field.key === key,
                                            )?.label || key}
                                        </dt>
                                        <dd>
                                            {row._refs?.[key] ||
                                                (typeof row[key] === "boolean"
                                                    ? row[key]
                                                        ? "Có"
                                                        : "Không"
                                                    : (row[key] ?? "—"))}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <details>
                                <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-[var(--brand-text)]">
                                    Xem bản ghi đầy đủ
                                </summary>
                                <pre className="mt-2 whitespace-pre-wrap break-all rounded-xl bg-[var(--surface-2)] p-3 font-mono text-xs leading-6">
                                    {JSON.stringify(
                                        Object.fromEntries(
                                            Object.entries(row).filter(
                                                ([key]) => key !== "_refs",
                                            ),
                                        ),
                                        null,
                                        2,
                                    )}
                                </pre>
                            </details>
                        </article>
                    ))}
                </div>
            </DataState>
            <Pagination
                data={state.data}
                onPage={(value) => update("page", String(value))}
            />
            <Link className="aw-text-link mt-5" to="/admin/advanced">
                Chọn bảng dữ liệu khác →
            </Link>
        </Page>
    );
}
export default function AdminTablePage() {
    const { tableKey } = useParams();
    return <TableBrowser key={tableKey} tableKey={tableKey} />;
}
