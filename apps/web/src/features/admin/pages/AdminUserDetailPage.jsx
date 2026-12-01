import { useState } from "react";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import { Archive, KeyRound, Pencil, RotateCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
    Badge,
    Button,
    DataState,
    Metric,
    Page,
} from "../components/WorkspaceUI.jsx";
import { ArchiveDialog, UserEditor } from "../components/WorkspaceForms.jsx";
import { date, expiry, roles, useAdminData } from "../workspace.js";
import useAuthStore from "@/stores/authStore.js";
import ResetPasswordDialog from "../components/ResetPasswordDialog.jsx";

function UserDetail({ id }) {
    const state = useAdminData(`users/${id}`);
    const [modal, setModal] = useState(null);
    const currentUser = useAuthStore((value) => value.user);
    const user = state.data;
    const saved = () => {
        setModal(null);
        state.reload();
    };
    return (
        <Page
            title={user?.name || "Chi tiết người dùng"}
            description={user?.email}
            back={{ href: "/admin/users", label: "Người dùng" }}
            action={
                user && (
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={() => setModal("edit")}>
                            <Pencil size={16} />
                            Chỉnh sửa
                        </Button>
                        {user.id === currentUser?.id ? (
                            <Link
                                to="/admin/profile/password"
                                className="aw-button"
                            >
                                <KeyRound size={16} />
                                Đổi mật khẩu
                            </Link>
                        ) : (
                            !user.isDelete &&
                            ["STUDENT", "TEACHER", "ADMIN"].includes(user.role) && (
                                <Button onClick={() => setModal("password")}>
                                    <KeyRound size={16} />
                                    Cấp lại mật khẩu
                                </Button>
                            )
                        )}
                        <Button
                            disabled={user.id === currentUser?.id}
                            onClick={() => setModal("archive")}
                            variant={user.isDelete ? "default" : "danger"}
                        >
                            {user.isDelete ? (
                                <RotateCcw size={16} />
                            ) : (
                                <Archive size={16} />
                            )}
                            {user.isDelete ? "Khôi phục" : "Lưu trữ"}
                        </Button>
                    </div>
                )
            }
        >
            <DataState {...state}>
                {user && (
                    <>
                        <div className="mb-5 flex flex-wrap items-center gap-2">
                            <UserAvatar user={user} className="mr-1 h-12 w-12 rounded-full text-base" alt={`Ảnh đại diện của ${user.name}`} />
                            <Badge tone="brand">{roles[user.role]}</Badge>
                            <Badge tone={user.isDelete ? "neutral" : "good"}>
                                {user.isDelete
                                    ? "Đã lưu trữ"
                                    : "Đang hoạt động"}
                            </Badge>
                            {user.id === currentUser?.id && (
                                <Badge>Tài khoản của bạn</Badge>
                            )}
                        </div>
                        <div className="aw-metrics">
                            <Metric
                                label="Khóa phụ trách"
                                value={user._count.courses}
                            />
                            <Metric
                                label="Lượt ghi danh"
                                value={user._count.enrollments}
                            />
                            <Metric
                                label="Lượt làm quiz"
                                value={user._count.quizAttempts}
                            />
                            <Metric
                                label="Chứng nhận"
                                value={user._count.certificates}
                            />
                        </div>
                        <div className="aw-grid">
                            <div className="aw-stack">
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>
                                            {user.role === "TEACHER"
                                                ? "Khóa học phụ trách"
                                                : "Khóa học đã tham gia"}
                                        </h2>
                                    </div>
                                    <p className="aw-muted mb-4">
                                        Hiển thị tối đa 20 khóa gần nhất, gồm cả
                                        dữ liệu đã lưu trữ.
                                    </p>
                                    {user.role === "TEACHER" ? (
                                        <>
                                            {user.courses.map((course) => (
                                                <Link
                                                    className="aw-row"
                                                    key={course.id}
                                                    to={`/admin/courses/${course.id}`}
                                                >
                                                    <div className="aw-row-content">
                                                        <h3>{course.title}</h3>
                                                        <p>
                                                            {
                                                                course._count
                                                                    .lessons
                                                            }{" "}
                                                            bài học ·{" "}
                                                            {
                                                                course._count
                                                                    .enrollments
                                                            }{" "}
                                                            học viên
                                                        </p>
                                                    </div>
                                                    <Badge
                                                        tone={
                                                            course.isDelete
                                                                ? "neutral"
                                                                : course.status
                                                                  ? "good"
                                                                  : "brand"
                                                        }
                                                    >
                                                        {course.isDelete
                                                            ? "Đã lưu trữ"
                                                            : course.status
                                                              ? "Đang mở"
                                                              : "Đang đóng"}
                                                    </Badge>
                                                </Link>
                                            ))}
                                            {!user.courses.length && (
                                                <p className="aw-muted">
                                                    Chưa phụ trách khóa học nào.
                                                </p>
                                            )}
                                            <Link
                                                className="aw-text-link mt-3"
                                                to={`/admin/courses?teacherId=${id}&state=all`}
                                            >
                                                Xem toàn bộ khóa phụ trách →
                                            </Link>
                                        </>
                                    ) : (
                                        <>
                                            {user.enrollments.map(
                                                (enrollment) => (
                                                    <Link
                                                        className="aw-row"
                                                        key={enrollment.id}
                                                        to={`/admin/courses/${enrollment.courseId}?tab=students`}
                                                    >
                                                        <div className="aw-row-content">
                                                            <h3>
                                                                {
                                                                    enrollment
                                                                        .course
                                                                        .title
                                                                }
                                                            </h3>
                                                            <p>
                                                                Ghi danh{" "}
                                                                {date(
                                                                    enrollment.enrolledAt,
                                                                )}{" "}
                                                                · Hết hạn{" "}
                                                                {expiry(
                                                                    enrollment.expiresAt,
                                                                )}
                                                            </p>
                                                        </div>
                                                        <Badge
                                                            tone={
                                                                enrollment
                                                                    .course
                                                                    .isDelete
                                                                    ? "neutral"
                                                                    : new Date(
                                                                            enrollment.expiresAt,
                                                                        ) >
                                                                        new Date()
                                                                      ? "good"
                                                                      : "neutral"
                                                            }
                                                        >
                                                            {enrollment.course
                                                                .isDelete
                                                                ? "Khóa lưu trữ"
                                                                : new Date(
                                                                        enrollment.expiresAt,
                                                                    ) >
                                                                    new Date()
                                                                  ? "Còn hạn"
                                                                  : "Hết hạn"}
                                                        </Badge>
                                                    </Link>
                                                ),
                                            )}
                                            {!user.enrollments.length && (
                                                <p className="aw-muted">
                                                    Chưa có lượt ghi danh.
                                                </p>
                                            )}
                                        </>
                                    )}
                                </section>
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Kết quả quiz gần nhất</h2>
                                    </div>
                                    <p className="aw-muted mb-4">
                                        Tối đa 20 lượt đã nộp. Kết quả được giữ
                                        nguyên theo bài làm.
                                    </p>
                                    {user.attempts.map((attempt) => (
                                        <div
                                            className="aw-row"
                                            key={attempt.id}
                                        >
                                            <div className="aw-row-content">
                                                <h3>{attempt.quiz.title}</h3>
                                                <p>
                                                    {date(
                                                        attempt.submittedAt,
                                                        true,
                                                    )}
                                                </p>
                                            </div>
                                            <Badge tone="brand">
                                                {attempt.score ?? "—"}%
                                            </Badge>
                                        </div>
                                    ))}
                                    {!user.attempts.length && (
                                        <p className="aw-muted">
                                            Chưa có bài làm đã nộp.
                                        </p>
                                    )}
                                </section>
                            </div>
                            <section className="aw-panel self-start">
                                <div className="aw-section-title">
                                    <h2>Thông tin tài khoản</h2>
                                </div>
                                <dl className="aw-facts">
                                    <div>
                                        <dt>Mã học sinh</dt>
                                        <dd>{user.studentCode || "—"}</dd>
                                    </div>
                                    <div>
                                        <dt>Vai trò</dt>
                                        <dd>{roles[user.role]}</dd>
                                    </div>
                                    <div>
                                        <dt>Ngày tạo</dt>
                                        <dd>{date(user.createdAt, true)}</dd>
                                    </div>
                                    <div>
                                        <dt>Cập nhật</dt>
                                        <dd>{date(user.updatedAt, true)}</dd>
                                    </div>
                                </dl>
                                <Link
                                    className="aw-text-link"
                                    to={`/admin/logs?entity=user&entityId=${id}`}
                                >
                                    Lịch sử quản trị tài khoản →
                                </Link>
                            </section>
                        </div>
                    </>
                )}
            </DataState>
            {modal === "edit" && (
                <UserEditor
                    user={user}
                    onClose={() => setModal(null)}
                    onSaved={saved}
                />
            )}
            {modal === "password" && (
                <ResetPasswordDialog
                    user={user}
                    onClose={() => setModal(null)}
                    onSaved={saved}
                />
            )}
            {modal === "archive" && (
                <ArchiveDialog
                    entity="user"
                    record={user}
                    onClose={() => setModal(null)}
                    onSaved={saved}
                />
            )}
        </Page>
    );
}
export default function AdminUserDetailPage() {
    const { id } = useParams();
    return <UserDetail key={id} id={id} />;
}
