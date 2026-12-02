import { Link, useSearchParams } from "react-router-dom";
import { History, X } from "lucide-react";
import {
    Badge,
    Button,
    DataState,
    Page,
    Pagination,
    SearchBox,
} from "../components/WorkspaceUI.jsx";
import { actions, date, roles, useAdminData } from "../workspace.js";

const fieldLabels = {
    name: "Họ tên",
    email: "Email",
    role: "Vai trò",
    isDelete: "Lưu trữ",
    studentCode: "Mã học sinh",
    title: "Tên khóa học",
    teacherId: "ID giáo viên",
    description: "Mô tả",
    price: "Học phí (nghìn đồng)",
    listPrice: "Giá gốc (nghìn đồng)",
    durationMonths: "Thời hạn (tháng)",
    status: "Mở đăng ký",
};
const formatValue = (value) =>
    value === null || value === undefined || value === ""
        ? "—"
        : typeof value === "boolean"
          ? value
              ? "Có"
              : "Không"
          : roles[value] || String(value);

export default function AdminLogsPage() {
    const [params, setParams] = useSearchParams();
    const state = useAdminData(`logs?${params.toString()}`);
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
            title="Nhật ký quản trị"
            description="Lịch sử thay đổi tài khoản và khóa học từ khi áp dụng Admin mới."
        >
            <div className="aw-toolbar">
                <SearchBox
                    value={params.get("q") || ""}
                    onChange={(value) => update("q", value)}
                    placeholder="Tìm người thực hiện, đối tượng hoặc lý do"
                />
                <div className="aw-filter-row">
                    <select
                        className="aw-select"
                        aria-label="Loại đối tượng"
                        value={params.get("entity") || ""}
                        onChange={(event) =>
                            update("entity", event.target.value)
                        }
                    >
                        <option value="">Mọi đối tượng</option>
                        <option value="user">Người dùng</option>
                        <option value="course">Khóa học</option>
                    </select>
                </div>
            </div>
            {params.get("entityId") && (
                <div className="aw-note flex items-center justify-between gap-2">
                    Đang xem lịch sử một đối tượng.
                    <Button
                        aria-label="Bỏ lọc đối tượng"
                        onClick={() => update("entityId", "")}
                    >
                        <X size={17} />
                    </Button>
                </div>
            )}
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-stack">
                    {state.data?.items.map((log) => {
                        const changes = Object.keys(log.after || {}).filter(
                            (key) =>
                                JSON.stringify(log.before?.[key]) !==
                                JSON.stringify(log.after[key]),
                        );
                        return (
                            <article className="aw-panel" key={log.id}>
                                <div className="flex items-start gap-3">
                                    <span className="aw-avatar">
                                        <History size={19} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge tone="brand">
                                                {actions[log.action] ||
                                                    log.action}
                                            </Badge>
                                            <span className="aw-muted">
                                                {date(log.createdAt, true)}
                                            </span>
                                        </div>
                                        <Link
                                            className="aw-text-link break-words"
                                            to={`/admin/${log.entity === "user" ? "users" : "courses"}/${log.entityId}`}
                                        >
                                            {log.entityName}
                                        </Link>
                                        <p className="aw-muted">
                                            Thực hiện bởi{" "}
                                            <Link
                                                className="aw-text-link underline"
                                                to={`/admin/users/${log.actorId}`}
                                            >
                                                {log.actorName}
                                            </Link>
                                        </p>
                                        <p className="mt-3 text-sm whitespace-pre-wrap break-words">
                                            {log.reason}
                                        </p>
                                        {log.action.startsWith("PASSWORD_") ? (
                                            <p className="aw-muted mt-3">
                                                Mật khẩu không được lưu trong
                                                nhật ký. Các phiên đăng nhập cũ
                                                đã hết hiệu lực.
                                            </p>
                                        ) : (
                                            <details className="mt-2">
                                                <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-[var(--brand-text)]">
                                                    Xem nội dung thay đổi (
                                                    {changes.length})
                                                </summary>
                                                <div className="aw-audit-changes">
                                                    {changes.map((key) => (
                                                        <div
                                                            className="aw-audit-change"
                                                            key={key}
                                                        >
                                                            <strong>
                                                                {fieldLabels[
                                                                    key
                                                                ] || key}
                                                            </strong>
                                                            <span className="text-[var(--muted)]">
                                                                {formatValue(
                                                                    log
                                                                        .before?.[
                                                                        key
                                                                    ],
                                                                )}
                                                            </span>
                                                            <span aria-label="thành">
                                                                {" "}
                                                                →{" "}
                                                            </span>
                                                            <span>
                                                                {formatValue(
                                                                    log.after[
                                                                        key
                                                                    ],
                                                                )}
                                                            </span>
                                                        </div>
                                                    ))}
                                                    {!changes.length && (
                                                        <p className="aw-muted">
                                                            Thông tin không thay
                                                            đổi.
                                                        </p>
                                                    )}
                                                </div>
                                            </details>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </DataState>
            <Pagination
                data={state.data}
                onPage={(value) => update("page", String(value))}
            />
        </Page>
    );
}
