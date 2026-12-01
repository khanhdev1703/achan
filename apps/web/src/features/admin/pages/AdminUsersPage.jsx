import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    Badge,
    Button,
    DataState,
    Page,
    Pagination,
    SearchBox,
} from "../components/WorkspaceUI.jsx";
import { UserEditor } from "../components/WorkspaceForms.jsx";
import { date, roles, useAdminData } from "../workspace.js";
import UserAvatar from "@/components/ui/UserAvatar.jsx";

export default function AdminUsersPage() {
    const [params, setParams] = useSearchParams();
    const [creating, setCreating] = useState(false);
    const navigate = useNavigate();
    const state = useAdminData(`users?${params.toString()}`);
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
            title="Người dùng"
            description="Quản lý tài khoản và tra cứu hoạt động của học sinh, giáo viên."
            action={
                <Button variant="primary" onClick={() => setCreating(true)}>
                    <Plus size={17} />
                    Thêm người dùng
                </Button>
            }
        >
            <nav className="aw-tabs" aria-label="Vai trò người dùng">
                {[["", "Tất cả"], ...Object.entries(roles)].map(
                    ([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={(params.get("role") || "") === key}
                            onClick={() => update("role", key)}
                        >
                            {label}
                        </button>
                    ),
                )}
            </nav>
            <div className="aw-toolbar">
                <SearchBox
                    value={params.get("q") || ""}
                    onChange={(value) => update("q", value)}
                    placeholder="Tìm tên, email hoặc mã học sinh"
                />
                <div className="aw-filter-row">
                    <select
                        className="aw-select"
                        aria-label="Trạng thái tài khoản"
                        value={params.get("state") || "active"}
                        onChange={(event) =>
                            update("state", event.target.value)
                        }
                    >
                        <option value="active">Đang hoạt động</option>
                        <option value="archived">Đã lưu trữ</option>
                        <option value="all">Mọi trạng thái</option>
                    </select>
                </div>
            </div>
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-cards">
                    {state.data?.items.map((user) => (
                        <Link
                            className="aw-card"
                            key={user.id}
                            to={`/admin/users/${user.id}`}
                        >
                            <div className="aw-card-top">
                                <UserAvatar user={user} className="aw-avatar" />
                                <div className="min-w-0 flex-1">
                                    <h2>{user.name}</h2>
                                    <p>{user.email}</p>
                                </div>
                                <ArrowUpRight
                                    size={17}
                                    className="shrink-0 text-[var(--muted)]"
                                />
                            </div>
                            <div className="mb-4 flex flex-wrap gap-2">
                                <Badge tone="brand">{roles[user.role]}</Badge>
                                {user.isDelete ? (
                                    <Badge>Đã lưu trữ</Badge>
                                ) : (
                                    <Badge tone="good">Hoạt động</Badge>
                                )}
                                {user.studentCode && (
                                    <Badge>{user.studentCode}</Badge>
                                )}
                            </div>
                            <div className="aw-card-footer">
                                <span>
                                    {user.role === "TEACHER"
                                        ? `${user._count.courses} khóa phụ trách`
                                        : user.role === "STUDENT"
                                          ? `${user._count.enrollments} lượt ghi danh`
                                          : "Quản trị hệ thống"}
                                </span>
                                <span>{date(user.createdAt)}</span>
                            </div>
                        </Link>
                    ))}
                </div>
            </DataState>
            <Pagination
                data={state.data}
                onPage={(value) => update("page", String(value))}
            />
            {creating && (
                <UserEditor
                    onClose={() => setCreating(false)}
                    onSaved={(user) => {
                        setCreating(false);
                        navigate(`/admin/users/${user.id}`);
                    }}
                />
            )}
        </Page>
    );
}
