import { ChevronRight, LockKeyhole, LogOut, Pencil, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import ProfileAppearance from "../components/ProfileAppearance.jsx";
import useAuthStore from "@/stores/authStore";

export default function AdminProfilePage() {
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const navigate = useNavigate();
    const items = [
        { path: "/admin/profile/personal", label: "Thông tin cá nhân", description: "Tên, email và ảnh đại diện", icon: UserRound },
        { path: "/admin/profile/password", label: "Đổi mật khẩu", description: "Thay đổi mật khẩu tài khoản", icon: LockKeyhole },
    ];

    return (
        <div className="min-h-full bg-[var(--surface-3)] text-[var(--ink)]">
            <div className="mx-auto w-full max-w-[720px] space-y-4 px-4 pb-10 pt-5 sm:px-6">
                <section className="flex flex-col items-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-card">
                    <Link to="/admin/profile/personal" aria-label="Đổi ảnh đại diện" className="relative rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]">
                        <UserAvatar user={user} className="h-24 w-24 rounded-full text-3xl" />
                        <span className="absolute bottom-0 right-0 rounded-full border-2 border-[var(--surface)] bg-[var(--brand-solid)] p-2 text-white"><Pencil size={14} /></span>
                    </Link>
                    <h2 className="mt-4 max-w-full break-words text-lg font-semibold text-[var(--ink)]">{user?.name || "Quản trị viên"}</h2>
                    <p className="mt-1 max-w-full break-all text-sm text-[var(--muted)]">{user?.email}</p>
                    <span className="mt-3 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-text)]">Quản trị viên</span>
                </section>
                <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-card">
                    {items.map(({ icon: Icon, ...item }) => (
                        <Link key={item.path} to={item.path} className="flex min-h-16 items-center gap-3 border-b border-[var(--line)] px-4 py-3 last:border-0 hover:bg-[var(--surface-2)]">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-text)]"><Icon size={18} /></span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-[13px] font-semibold text-[var(--ink)]">{item.label}</span>
                                <span className="mt-0.5 block text-xs text-[var(--muted)]">{item.description}</span>
                            </span>
                            <ChevronRight size={17} className="shrink-0 text-[var(--muted)]" />
                        </Link>
                    ))}
                </section>
                <ProfileAppearance />
                <button type="button" onClick={() => { logout(); navigate("/login", { replace: true }); }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]">
                    <LogOut size={17} />Đăng xuất
                </button>
            </div>
        </div>
    );
}
