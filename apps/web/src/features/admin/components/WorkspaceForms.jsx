import { useState } from "react";
import adminApi from "../api.js";
import {
    errorMessage,
    queryString,
    roles,
    useAdminData,
} from "../workspace.js";
import {
    Button,
    DataState,
    Field,
    Modal,
    Pagination,
    SearchBox,
} from "./WorkspaceUI.jsx";
import useAuthStore from "@/stores/authStore.js";
import { validatePassword } from "@/features/profile/password.js";

export function UserEditor({ user, onClose, onSaved }) {
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const currentUser = useAuthStore((state) => state.user);
    const submit = async (event) => {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        if (!user) {
            const problem = validatePassword(form.password, form.password);
            if (problem) {
                setError(problem);
                return;
            }
        }
        setBusy(true);
        setError("");
        try {
            const saved = await adminApi.saveUser(user?.id, form);
            if (saved.id === currentUser?.id)
                useAuthStore.getState().setUser({ ...currentUser, ...saved });
            onSaved(saved);
        } catch (requestError) {
            setError(errorMessage(requestError));
            setBusy(false);
        }
    };
    return (
        <Modal
            title={user ? "Chỉnh sửa tài khoản" : "Thêm người dùng"}
            onClose={onClose}
            busy={busy}
        >
            <form className="aw-form" onSubmit={submit}>
                <Field label="Họ tên">
                    <input
                        name="name"
                        required
                        maxLength={100}
                        autoComplete="name"
                        defaultValue={user?.name || ""}
                    />
                </Field>
                <Field label="Email">
                    <input
                        name="email"
                        type="email"
                        required
                        maxLength={200}
                        autoComplete="email"
                        defaultValue={user?.email || ""}
                    />
                </Field>
                <Field
                    label="Vai trò"
                    hint={
                        user
                            ? "Tài khoản có dữ liệu học tập hoặc còn phụ trách khóa học sẽ được kiểm tra trước khi đổi vai trò."
                            : undefined
                    }
                >
                    <select name="role" defaultValue={user?.role || "STUDENT"}>
                        {Object.entries(roles).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </Field>
                {!user && (
                    <Field
                        label="Mật khẩu ban đầu"
                        hint="Không được để trống hoặc chứa dấu cách. Người dùng có thể tự đổi mật khẩu sau khi đăng nhập."
                    >
                        <input
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            required
                        />
                    </Field>
                )}
                <Field
                    label="Lý do thay đổi"
                    hint="Lưu trong nhật ký quản trị."
                >
                    <textarea
                        name="reason"
                        required
                        maxLength={500}
                        placeholder="Ví dụ: Tạo tài khoản cho giáo viên mới"
                    />
                </Field>
                {error && (
                    <p role="alert" className="aw-error">
                        {error}
                    </p>
                )}
                <div className="aw-form-actions">
                    <Button onClick={onClose} disabled={busy}>
                        Hủy
                    </Button>
                    <Button type="submit" variant="primary" disabled={busy}>
                        {busy ? "Đang lưu…" : "Lưu tài khoản"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function TeacherPicker({ selected, onChange }) {
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const state = useAdminData(`teachers?${queryString({ q, page })}`);
    return (
        <div>
            <p className="text-[13px] font-semibold mb-2">
                Giáo viên phụ trách
            </p>
            {selected && (
                <p className="aw-note">
                    Đã chọn: <strong>{selected.name}</strong>
                    <br />
                    {selected.email}
                </p>
            )}
            <SearchBox
                value={q}
                onChange={(value) => {
                    setQ(value);
                    setPage(1);
                }}
                placeholder="Tìm giáo viên theo tên hoặc email"
            />
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-picker-results">
                    {state.data?.items.map((teacher) => (
                        <button
                            type="button"
                            key={teacher.id}
                            aria-pressed={selected?.id === teacher.id}
                            style={
                                selected?.id === teacher.id
                                    ? { background: "var(--brand-soft)" }
                                    : undefined
                            }
                            onClick={() => onChange(teacher)}
                        >
                            {teacher.name}
                            <span className="block text-xs text-[var(--muted)]">
                                {teacher.email}
                            </span>
                        </button>
                    ))}
                </div>
                <Pagination data={state.data} onPage={setPage} />
            </DataState>
        </div>
    );
}

export function CourseEditor({ course, onClose, onSaved }) {
    const [teacher, setTeacher] = useState(course?.teacher || null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        if (!teacher) {
            setError("Vui lòng chọn giáo viên phụ trách.");
            return;
        }
        const form = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        setError("");
        try {
            const saved = await adminApi.saveCourse(course?.id, {
                ...form,
                price: Number(form.price),
                listPrice:
                    form.listPrice === ""
                        ? null
                        : Number(form.listPrice),
                durationMonths: Number(form.durationMonths),
                status: form.status === "true",
                teacherId: teacher.id,
            });
            onSaved(saved);
        } catch (requestError) {
            setError(errorMessage(requestError));
            setBusy(false);
        }
    };
    return (
        <Modal
            title={course ? "Chỉnh sửa khóa học" : "Tạo khóa học"}
            onClose={onClose}
            busy={busy}
        >
            <form className="aw-form" onSubmit={submit}>
                <Field label="Tên khóa học">
                    <input
                        name="title"
                        required
                        maxLength={200}
                        defaultValue={course?.title || ""}
                    />
                </Field>
                <TeacherPicker selected={teacher} onChange={setTeacher} />
                <Field label="Mô tả">
                    <textarea
                        name="description"
                        maxLength={10000}
                        defaultValue={course?.description || ""}
                    />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field
                        label="Giá khuyến mãi (nghìn đồng)"
                        hint="Giá khách thực trả; 0 = miễn phí"
                    >
                        <input
                            name="price"
                            type="number"
                            min={0}
                            max={1000000}
                            step={1}
                            required
                            defaultValue={course?.price ?? 0}
                        />
                    </Field>
                    <Field
                        label="Giá gốc (nghìn đồng)"
                        hint="Để trống nếu không khuyến mãi"
                    >
                        <input
                            name="listPrice"
                            type="number"
                            min={1}
                            max={1000000}
                            step={1}
                            defaultValue={course?.listPrice ?? ""}
                        />
                    </Field>
                    <Field label="Thời hạn (tháng)" hint="0 = không giới hạn">
                        <input
                            name="durationMonths"
                            type="number"
                            min={0}
                            max={120}
                            step={1}
                            required
                            defaultValue={course?.durationMonths ?? 6}
                        />
                    </Field>
                </div>
                <Field label="Trạng thái">
                    <select
                        name="status"
                        defaultValue={String(course?.status ?? false)}
                    >
                        <option value="false">Đóng đăng ký</option>
                        <option value="true">Mở đăng ký</option>
                    </select>
                </Field>
                <Field label="Lý do thay đổi">
                    <textarea
                        name="reason"
                        required
                        maxLength={500}
                        placeholder="Nêu lý do tạo hoặc chỉnh sửa khóa học"
                    />
                </Field>
                {error && (
                    <p role="alert" className="aw-error">
                        {error}
                    </p>
                )}
                <div className="aw-form-actions">
                    <Button onClick={onClose} disabled={busy}>
                        Hủy
                    </Button>
                    <Button type="submit" variant="primary" disabled={busy}>
                        {busy ? "Đang lưu…" : "Lưu khóa học"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export function ArchiveDialog({ entity, record, onClose, onSaved }) {
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const restore = record.isDelete;
    const submit = async (event) => {
        event.preventDefault();
        const reason = new FormData(event.currentTarget).get("reason");
        setBusy(true);
        setError("");
        try {
            const saved = await (
                entity === "user" ? adminApi.saveUser : adminApi.saveCourse
            )(record.id, { isDelete: !restore, reason });
            onSaved(saved);
        } catch (requestError) {
            setError(errorMessage(requestError));
            setBusy(false);
        }
    };
    return (
        <Modal
            title={`${restore ? "Khôi phục" : "Lưu trữ"} ${entity === "user" ? "tài khoản" : "khóa học"}`}
            onClose={onClose}
            busy={busy}
        >
            <form className="aw-form" onSubmit={submit}>
                <p className="text-sm font-semibold break-words">
                    {record.name || record.title}
                </p>
                <p className="aw-muted">
                    {restore
                        ? "Khôi phục trạng thái trước khi lưu trữ. Các dữ liệu liên quan được giữ nguyên."
                        : entity === "user"
                          ? "Tài khoản sẽ không thể đăng nhập. Lịch sử học tập và dữ liệu liên quan được giữ lại để có thể khôi phục."
                          : "Khóa học sẽ được ẩn và không thể truy cập trong thời gian lưu trữ. Bài giảng và lịch sử ghi danh được giữ lại."}
                </p>
                <Field label="Lý do">
                    <textarea name="reason" required maxLength={500} />
                </Field>
                {error && (
                    <p role="alert" className="aw-error">
                        {error}
                    </p>
                )}
                <div className="aw-form-actions">
                    <Button onClick={onClose} disabled={busy}>
                        Hủy
                    </Button>
                    <Button
                        type="submit"
                        variant={restore ? "primary" : "danger"}
                        disabled={busy}
                    >
                        {busy
                            ? "Đang lưu…"
                            : restore
                              ? "Khôi phục"
                              : "Xác nhận lưu trữ"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
