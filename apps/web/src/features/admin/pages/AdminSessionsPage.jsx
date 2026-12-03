import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import {
    Badge,
    Button,
    DataState,
    Modal,
    Page,
    Pagination,
    SearchBox,
} from "../components/WorkspaceUI.jsx";
import { date, errorMessage, roles, useAdminData } from "../workspace.js";
import adminApi from "../api.js";
import UserAvatar from "@/components/ui/UserAvatar.jsx";

const states = [
    ["active", "Đang hoạt động"],
    ["expired", "Hết hạn"],
    ["all", "Tất cả"],
];

const statusOf = (session) =>
    new Date(session.expiresAt) <= new Date() ? "expired" : "active";

const statusLabel = {
    active: "Đang hoạt động",
    expired: "Hết hạn",
};

const statusTone = {
    active: "good",
    expired: "warn",
};

function RevokeDialog({ session, onClose, onDone }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const submit = async () => {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            await adminApi.revokeSession(session.id);
            onDone();
        } catch (requestError) {
            setError(errorMessage(requestError));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal
            title="Thu hồi phiên đăng nhập"
            busy={busy}
            onClose={onClose}
        >
            <div className="aw-form">
                <p className="aw-note">
                    <strong>{session.user.name}</strong>
                    <br />
                    {session.user.email}
                    <br />
                    Đăng nhập lúc {date(session.createdAt, true)}
                </p>
                <p className="aw-muted">
                    Phiên sẽ bị xoá khỏi hệ thống và không thể tự gia hạn
                    nữa. Access token đang dùng vẫn có hiệu lực tới khi hết
                    hạn, tối đa 15 phút.
                </p>
                {error && (
                    <p role="alert" className="aw-error">
                        {error}
                    </p>
                )}
                <div className="aw-form-actions">
                    <Button disabled={busy} onClick={onClose}>
                        Hủy
                    </Button>
                    <Button
                        variant="danger"
                        disabled={busy}
                        onClick={submit}
                    >
                        {busy ? "Đang thu hồi…" : "Thu hồi phiên"}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}

export default function AdminSessionsPage() {
    const [params, setParams] = useSearchParams();
    const [revoking, setRevoking] = useState(null);
    const state = useAdminData(`sessions?${params.toString()}`);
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
            title="Phiên đăng nhập"
            description="Mỗi tài khoản chỉ có một phiên; đăng nhập ở thiết bị khác sẽ thay phiên cũ."
        >
            <nav className="aw-tabs" aria-label="Trạng thái phiên">
                {states.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        aria-pressed={(params.get("state") || "active") === key}
                        onClick={() => update("state", key)}
                    >
                        {label}
                    </button>
                ))}
            </nav>
            <div className="aw-toolbar">
                <SearchBox
                    value={params.get("q") || ""}
                    onChange={(value) => update("q", value)}
                    placeholder="Tìm tên, email hoặc mã học sinh"
                />
            </div>
            <p className="aw-note">
                Đăng nhập mới thay thế phiên cũ của cùng tài khoản. Thu hồi
                sẽ xoá hẳn phiên khỏi hệ thống; access token hiện tại hết hạn
                trong tối đa 15 phút.
            </p>
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-stack">
                    {state.data?.items.map((session) => {
                        const status = statusOf(session);
                        return (
                            <article className="aw-panel" key={session.id}>
                                <div className="flex items-start gap-3">
                                    <UserAvatar
                                        user={session.user}
                                        className="aw-avatar"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Link
                                                className="aw-text-link"
                                                to={`/admin/users/${session.user.id}`}
                                            >
                                                {session.user.name}
                                            </Link>
                                            <Badge tone="brand">
                                                {roles[session.user.role]}
                                            </Badge>
                                            <Badge tone={statusTone[status]}>
                                                {statusLabel[status]}
                                            </Badge>
                                        </div>
                                        <p className="aw-muted break-words">
                                            {session.user.email}
                                        </p>
                                        <p className="aw-muted">
                                            Mã phiên{" "}
                                            <span className="font-mono">
                                                {session.code}
                                            </span>
                                        </p>
                                        <dl className="mt-3 grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-2">
                                            <div>
                                                <dt className="aw-muted">
                                                    Đăng nhập
                                                </dt>
                                                <dd>
                                                    {date(
                                                        session.createdAt,
                                                        true,
                                                    )}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="aw-muted">
                                                    Hết hạn
                                                </dt>
                                                <dd>
                                                    {date(
                                                        session.expiresAt,
                                                        true,
                                                    )}
                                                </dd>
                                            </div>
                                        </dl>
                                    </div>
                                </div>
                                {status === "active" && (
                                    <div className="mt-4 flex justify-end">
                                        <Button
                                            variant="danger"
                                            onClick={() =>
                                                setRevoking(session)
                                            }
                                        >
                                            <ShieldOff size={16} />
                                            Thu hồi phiên
                                        </Button>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            </DataState>
            <Pagination
                data={state.data}
                onPage={(value) => update("page", String(value))}
            />
            {revoking && (
                <RevokeDialog
                    session={revoking}
                    onClose={() => setRevoking(null)}
                    onDone={() => {
                        setRevoking(null);
                        state.reload();
                    }}
                />
            )}
        </Page>
    );
}
