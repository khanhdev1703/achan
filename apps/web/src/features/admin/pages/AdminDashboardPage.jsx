import UserAvatar from "@/components/ui/UserAvatar.jsx";
import {
    ArrowUpRight,
    BookOpen,
    GraduationCap,
    Users,
    UserRoundCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, DataState, Metric, Page } from "../components/WorkspaceUI.jsx";
import { date, roles, useAdminData } from "../workspace.js";

export default function AdminDashboardPage() {
    const state = useAdminData("summary");
    const data = state.data;
    const peak = Math.max(1, ...(data?.daily.map((day) => day.students) || []));
    return (
        <Page
            title="Tổng quan hệ thống"
            description="Theo dõi việc học, quản lý khóa học và nắm bắt những việc cần xử lý."
        >
            <DataState {...state}>
                {data && (
                    <>
                        <div className="aw-metrics">
                            <Metric
                                icon={Users}
                                label="Học sinh"
                                value={data.students}
                                hint="Tài khoản đang hoạt động"
                                href="/admin/users?role=STUDENT"
                            />
                            <Metric
                                icon={GraduationCap}
                                label="Giáo viên"
                                value={data.teachers}
                                hint="Tài khoản đang hoạt động"
                                href="/admin/users?role=TEACHER"
                            />
                            <Metric
                                icon={BookOpen}
                                label="Khóa đang mở"
                                value={data.courses}
                                hint="Đang tiếp nhận học sinh"
                                href="/admin/courses?status=open"
                            />
                            <Metric
                                icon={UserRoundCheck}
                                label="Lượt ghi danh còn hạn"
                                value={data.enrollments}
                                hint={`${data.certificates} chứng nhận đã cấp`}
                            />
                        </div>
                        <div className="aw-grid">
                            <div className="aw-stack">
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Nhịp học trong 7 ngày</h2>
                                        <Badge tone="brand">
                                            Theo giờ Việt Nam
                                        </Badge>
                                    </div>
                                    <p className="aw-muted">
                                        Số học sinh có hoạt động học mỗi ngày.
                                    </p>
                                    <div
                                        className="aw-chart"
                                        role="img"
                                        aria-label={data.daily
                                            .map(
                                                (day) =>
                                                    `${day.date}: ${day.students} học sinh`,
                                            )
                                            .join("; ")}
                                    >
                                        {data.daily.map((day) => (
                                            <div
                                                className="aw-chart-day"
                                                key={day.date}
                                            >
                                                <span>{day.students}</span>
                                                <div
                                                    className="aw-chart-bar"
                                                    style={{
                                                        height: `${Math.max(2, (day.students / peak) * 100)}px`,
                                                    }}
                                                />
                                                <span>
                                                    {day.date.slice(8)}/
                                                    {day.date.slice(5, 7)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-4">
                                        <div>
                                            <strong>
                                                {Math.round(
                                                    data.daily.reduce(
                                                        (sum, day) =>
                                                            sum +
                                                            day.studySeconds,
                                                        0,
                                                    ) / 60,
                                                ).toLocaleString("vi-VN")}
                                            </strong>
                                            <p className="aw-muted">phút học</p>
                                        </div>
                                        <div>
                                            <strong>
                                                {data.daily.reduce(
                                                    (sum, day) =>
                                                        sum + day.lessons,
                                                    0,
                                                )}
                                            </strong>
                                            <p className="aw-muted">
                                                bài hoàn thành
                                            </p>
                                        </div>
                                        <div>
                                            <strong>
                                                {data.daily.reduce(
                                                    (sum, day) =>
                                                        sum + day.quizzes,
                                                    0,
                                                )}
                                            </strong>
                                            <p className="aw-muted">
                                                lượt nộp quiz
                                            </p>
                                        </div>
                                    </div>
                                </section>
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Yêu cầu đang chờ</h2>
                                        <Badge
                                            tone={
                                                data.pending
                                                    ? "brand"
                                                    : "neutral"
                                            }
                                        >
                                            {data.pending} yêu cầu
                                        </Badge>
                                    </div>
                                    <p className="aw-muted mb-4">
                                        Giáo viên phụ trách xét duyệt. Mở khóa
                                        học để tra cứu chi tiết; ưu tiên hiển
                                        thị yêu cầu chờ lâu nhất.
                                    </p>
                                    {!data.requests.length && (
                                        <p className="aw-muted">
                                            Hiện không có yêu cầu chờ xử lý.
                                        </p>
                                    )}
                                    {data.requests.map((request) => (
                                        <Link
                                            className="aw-row"
                                            key={request.id}
                                            to={`/admin/courses/${request.courseId}?tab=requests`}
                                        >
                                            <UserAvatar user={request.student} className="aw-avatar" />
                                            <div className="aw-row-content">
                                                <h3>{request.student.name}</h3>
                                                <p>{request.course.title}</p>
                                                <p>
                                                    GV:{" "}
                                                    {
                                                        request.course.teacher
                                                            .name
                                                    }{" "}
                                                    · {date(request.createdAt)}
                                                </p>
                                            </div>
                                            <ArrowUpRight
                                                size={17}
                                                className="shrink-0 text-[var(--muted)]"
                                            />
                                        </Link>
                                    ))}
                                </section>
                            </div>
                            <div className="aw-stack">
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Tài khoản mới</h2>
                                        <Link to="/admin/users">
                                            Xem tất cả{" "}
                                            <ArrowUpRight size={15} />
                                        </Link>
                                    </div>
                                    {data.recentUsers.map((user) => (
                                        <Link
                                            className="aw-row"
                                            key={user.id}
                                            to={`/admin/users/${user.id}`}
                                        >
                                            <UserAvatar user={user} className="aw-avatar" />
                                            <div className="aw-row-content">
                                                <h3>{user.name}</h3>
                                                <p>
                                                    {roles[user.role]} ·{" "}
                                                    {date(user.createdAt)}
                                                </p>
                                            </div>
                                        </Link>
                                    ))}
                                    {!data.recentUsers.length && (
                                        <p className="aw-muted">
                                            Chưa có tài khoản.
                                        </p>
                                    )}
                                </section>
                                <section
                                    className="aw-panel"
                                    style={{ background: "var(--brand-tint)" }}
                                >
                                    <Badge tone="brand">Vận hành Achan</Badge>
                                    <h2 className="mt-4 text-lg font-bold">
                                        Mọi thay đổi đều có dấu vết
                                    </h2>
                                    <p className="aw-muted mt-2">
                                        Tra cứu người thực hiện, lý do và nội
                                        dung thay đổi của tài khoản và khóa học.
                                    </p>
                                    <Link
                                        to="/admin/logs"
                                        className="aw-text-link mt-3"
                                    >
                                        Mở nhật ký quản trị{" "}
                                        <ArrowUpRight size={16} />
                                    </Link>
                                </section>
                            </div>
                        </div>
                    </>
                )}
            </DataState>
        </Page>
    );
}
