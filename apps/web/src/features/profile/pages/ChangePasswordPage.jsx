import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useNavigate } from "react-router-dom";
import profileApi from "../api.js";
import PasswordField from "../components/PasswordField.jsx";
import { validatePassword } from "../password.js";
import useAuthStore from "@/stores/authStore.js";

export default function ChangePasswordPage() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const update = (event) =>
        setForm((current) => ({
            ...current,
            [event.target.name]: event.target.value,
        }));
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
        if (form.newPassword === form.currentPassword) {
            setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            await profileApi.changePassword(form);
            useAuthStore.getState().logout({ passwordChanged: true });
            navigate("/login", {
                replace: true,
                state: { passwordChanged: true },
            });
        } catch (requestError) {
            setError(
                requestError?.response?.data?.message ||
                    "Không thể đổi mật khẩu. Vui lòng thử lại.",
            );
            setBusy(false);
        }
    };
    return (
        <div className="mx-auto w-full max-w-[720px] px-4 pb-10 pt-5 text-[var(--ink)] sm:px-6 sm:pt-8">
            <p className="mb-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-sm leading-6 text-[var(--muted)]">
                Nhập mật khẩu hiện tại để xác nhận. Sau khi đổi thành công, bạn
                cần đăng nhập lại bằng mật khẩu mới trên các thiết bị.
            </p>
            <form
                onSubmit={submit}
                className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6"
            >
                <PasswordField
                    label="Mật khẩu hiện tại"
                    name="currentPassword"
                    value={form.currentPassword}
                    onChange={update}
                    disabled={busy}
                    autoComplete="current-password"
                />
                <PasswordField
                    label="Mật khẩu mới"
                    name="newPassword"
                    value={form.newPassword}
                    onChange={update}
                    disabled={busy}
                    hint="Có thể dùng mật khẩu đơn giản. Không được để trống hoặc chứa dấu cách."
                />
                <PasswordField
                    label="Xác nhận mật khẩu mới"
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onChange={update}
                    disabled={busy}
                />
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm leading-6 text-[var(--danger)]"
                    >
                        {error}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-solid)] px-4 py-3 text-sm font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                    <LockKeyhole size={18} />
                    {busy ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
                </button>
            </form>
        </div>
    );
}
