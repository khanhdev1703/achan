import { useState } from "react";
import { CheckCircle, Copy, RefreshCw } from "lucide-react";
import { Button, Modal } from "./WorkspaceUI.jsx";
import PasswordField from "@/features/profile/components/PasswordField.jsx";
import {
    generatePassword,
    validatePassword,
} from "@/features/profile/password.js";
import adminApi from "../api.js";
import { errorMessage, roles } from "../workspace.js";

export default function ResetPasswordDialog({ user, onClose, onSaved }) {
    const [form, setForm] = useState({
        newPassword: "",
        confirmPassword: "",
    });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [copyMessage, setCopyMessage] = useState("");
    const update = (event) =>
        setForm((current) => ({
            ...current,
            [event.target.name]: event.target.value,
        }));
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(form.newPassword);
            setCopyMessage("Đã sao chép mật khẩu.");
        } catch {
            setCopyMessage(
                "Không thể tự sao chép. Hãy hiện mật khẩu và sao chép thủ công.",
            );
        }
    };
    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        const problem = validatePassword(
            form.newPassword,
            form.confirmPassword,
        );
        if (problem) {
            setError(problem);
            return;
        }
        setBusy(true);
        setError("");
        try {
            await adminApi.resetPassword(user.id, form);
            setForm((current) => ({
                ...current,
                confirmPassword: "",
            }));
            setDone(true);
        } catch (requestError) {
            setError(errorMessage(requestError));
        } finally {
            setBusy(false);
        }
    };
    return (
        <Modal
            title="Cấp lại mật khẩu"
            busy={busy}
            onClose={done ? onSaved : onClose}
        >
            {done ? (
                <div className="aw-form">
                    <div
                        role="status"
                        className="flex items-start gap-3 rounded-xl bg-[var(--success-soft)] p-4 text-sm leading-6 text-[var(--success)]"
                    >
                        <CheckCircle size={22} className="shrink-0" />
                        <p>
                            Đã cấp lại mật khẩu cho <strong>{user.name}</strong>
                            . Các phiên đăng nhập cũ đã hết hiệu lực.
                        </p>
                    </div>
                    <PasswordField
                        label="Mật khẩu mới đã cấp"
                        value={form.newPassword}
                        readOnly
                        autoComplete="off"
                    />
                    <p className="aw-muted">
                        Sao chép và chuyển mật khẩu cho đúng chủ tài khoản qua
                        kênh riêng. Thông tin này chỉ được giữ trong cửa sổ hiện
                        tại. Người nhận có thể tự đổi mật khẩu sau khi đăng
                        nhập.
                    </p>
                    <Button onClick={copy}>
                        <Copy size={17} />
                        Sao chép mật khẩu
                    </Button>
                    {copyMessage && (
                        <p role="status" className="aw-muted">
                            {copyMessage}
                        </p>
                    )}
                    <Button variant="primary" onClick={onSaved}>
                        Hoàn tất
                    </Button>
                </div>
            ) : (
                <form className="aw-form" onSubmit={submit}>
                    <p className="aw-note">
                        <strong>{user.name}</strong>
                        <br />
                        {user.email}
                        <br />
                        {roles[user.role]}
                    </p>
                    <PasswordField
                        label="Mật khẩu mới"
                        name="newPassword"
                        value={form.newPassword}
                        onChange={update}
                        disabled={busy}
                        hint="Có thể dùng mật khẩu đơn giản. Không được để trống hoặc chứa dấu cách."
                    />
                    <Button
                        disabled={busy}
                        onClick={() => {
                            const password = generatePassword();
                            setForm((current) => ({
                                ...current,
                                newPassword: password,
                                confirmPassword: password,
                            }));
                        }}
                    >
                        <RefreshCw size={17} />
                        Tạo mật khẩu ngẫu nhiên
                    </Button>
                    <PasswordField
                        label="Xác nhận mật khẩu mới"
                        name="confirmPassword"
                        value={form.confirmPassword}
                        onChange={update}
                        disabled={busy}
                    />
                    <p className="aw-muted">
                        Sau khi cấp lại, chủ tài khoản cần đăng nhập bằng mật
                        khẩu mới.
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
                        <Button type="submit" variant="primary" disabled={busy}>
                            {busy ? "Đang cấp lại…" : "Xác nhận cấp lại"}
                        </Button>
                    </div>
                </form>
            )}
        </Modal>
    );
}
