import { useState } from "react";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import { Archive, FileText, Pencil, RotateCcw } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
    Badge,
    Button,
    DataState,
    Metric,
    Page,
    Pagination,
} from "../components/WorkspaceUI.jsx";
import { ArchiveDialog, CourseEditor } from "../components/WorkspaceForms.jsx";
import {
    date,
    duration,
    expiry,
    money,
    requestStates,
    useAdminData,
} from "../workspace.js";

function CourseRows({ id, tab }) {
    const [params, setParams] = useSearchParams();
    const page = params.get("page") || 1;
    const state = useAdminData(`courses/${id}/${tab}?page=${page}`);
    return (
        <section className="aw-panel">
            <p className="aw-muted mb-5">
                {tab === "lessons"
                    ? "Bài học theo thứ tự giảng dạy. Giáo viên phụ trách cập nhật bài giảng, tài liệu và quiz."
                    : tab === "students"
                      ? "Lượt ghi danh gồm cả học viên đã hết hạn. Giáo viên phụ trách quản lý thời hạn học."
                      : "Yêu cầu do giáo viên phụ trách xét duyệt. Các yêu cầu đã hủy không hiển thị."}
            </p>
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div>
                    {state.data?.items.map((item) => (
                        <div className="aw-row" key={item.id}>
                            {tab === "lessons" ? (
                                <>
                                    <span className="aw-avatar">
                                        {item.order}
                                    </span>
                                    <div className="aw-row-content">
                                        <h3>{item.title}</h3>
                                        <p>
                                            {item.video
                                                ? "Có video"
                                                : "Chưa có video"}{" "}
                                            · {item._count.documents} tài liệu
                                            {item.duration
                                                ? ` · ${Math.round(item.duration / 60)} phút`
                                                : ""}
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {item.isFree && (
                                                <Badge tone="good">
                                                    Học thử miễn phí
                                                </Badge>
                                            )}
                                            {item.quiz ? (
                                                <Badge
                                                    tone={
                                                        item.quiz.isPublished
                                                            ? "brand"
                                                            : "neutral"
                                                    }
                                                >
                                                    Quiz:{" "}
                                                    {item.quiz._count.questions}{" "}
                                                    câu ·{" "}
                                                    {item.quiz.isPublished
                                                        ? "Đã xuất bản"
                                                        : "Bản nháp"}{" "}
                                                    · Đạt{" "}
                                                    {item.quiz.passingScore}%
                                                </Badge>
                                            ) : (
                                                <Badge>Chưa có quiz</Badge>
                                            )}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <UserAvatar user={item.student} className="aw-avatar" />
                                    <div className="aw-row-content">
                                        <Link
                                            to={`/admin/users/${item.studentId}`}
                                            className="aw-text-link"
                                            style={{ minHeight: 44 }}
                                        >
                                            {item.student.name}
                                        </Link>
                                        <p>
                                            {item.student.email}
                                            {item.student.isDelete
                                                ? " · Tài khoản lưu trữ"
                                                : ""}
                                        </p>
                                        {tab === "students" ? (
                                            <p>
                                                Ghi danh {date(item.enrolledAt)}{" "}
                                                · Hết hạn{" "}
                                                {expiry(item.expiresAt)}
                                            </p>
                                        ) : (
                                            <p>
                                                {item.type === "RENEW"
                                                    ? "Gia hạn"
                                                    : "Đăng ký"}{" "}
                                                ·{" "}
                                                {duration(item.durationMonths)}{" "}
                                                · {date(item.createdAt, true)}
                                            </p>
                                        )}
                                        <div className="mt-2">
                                            <Badge
                                                tone={
                                                    tab === "students"
                                                        ? new Date(
                                                              item.expiresAt,
                                                          ) > new Date()
                                                            ? "good"
                                                            : "neutral"
                                                        : item.status ===
                                                            "APPROVED"
                                                          ? "good"
                                                          : item.status ===
                                                              "PENDING"
                                                            ? "brand"
                                                            : "neutral"
                                                }
                                            >
                                                {tab === "students"
                                                    ? new Date(item.expiresAt) >
                                                      new Date()
                                                        ? "Còn hạn"
                                                        : "Hết hạn"
                                                    : requestStates[
                                                          item.status
                                                      ]}
                                            </Badge>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>
            </DataState>
            <Pagination
                data={state.data}
                onPage={(value) =>
                    setParams((current) => {
                        const next = new URLSearchParams(current);
                        next.set("page", value);
                        return next;
                    })
                }
            />
        </section>
    );
}

function CourseDetail({ id }) {
    const state = useAdminData(`courses/${id}`);
    const [params, setParams] = useSearchParams();
    const tab = ["lessons", "students", "requests"].includes(params.get("tab"))
        ? params.get("tab")
        : "overview";
    const [modal, setModal] = useState(null);
    const course = state.data;
    const saved = () => {
        setModal(null);
        state.reload();
    };
    return (
        <Page
            title={course?.title || "Chi tiết khóa học"}
            description={
                course
                    ? `Giáo viên phụ trách: ${course.teacher.name}`
                    : undefined
            }
            back={{ href: "/admin/courses", label: "Khóa học" }}
            action={
                course && (
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={() => setModal("edit")}>
                            <Pencil size={16} />
                            Chỉnh sửa
                        </Button>
                        <Button
                            variant={course.isDelete ? "default" : "danger"}
                            onClick={() => setModal("archive")}
                        >
                            {course.isDelete ? (
                                <RotateCcw size={16} />
                            ) : (
                                <Archive size={16} />
                            )}
                            {course.isDelete ? "Khôi phục" : "Lưu trữ"}
                        </Button>
                    </div>
                )
            }
        >
            <DataState {...state}>
                {course && (
                    <>
                        <div className="mb-5 flex flex-wrap gap-2">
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
                                      ? "Đang mở đăng ký"
                                      : "Đang đóng đăng ký"}
                            </Badge>
                            <Badge>{money(course.price)}</Badge>
                            {course.listPrice > course.price && (
                                <Badge>
                                    Giá gốc {money(course.listPrice)}
                                </Badge>
                            )}
                            <Badge>{duration(course.durationMonths)}</Badge>
                        </div>
                        <div className="aw-metrics">
                            <Metric
                                label="Bài học"
                                value={course._count.lessons}
                            />
                            <Metric
                                label="Lượt ghi danh"
                                value={course._count.enrollments}
                            />
                            <Metric
                                label="Chứng nhận"
                                value={course._count.certificates}
                            />
                            <Metric
                                label="Thời hạn (tháng)"
                                value={course.durationMonths || "∞"}
                                hint={
                                    course.durationMonths
                                        ? "Bắt đầu từ lúc duyệt"
                                        : "Không giới hạn"
                                }
                            />
                        </div>
                        <nav className="aw-tabs" aria-label="Nội dung khóa học">
                            {[
                                ["overview", "Tổng quan"],
                                ["lessons", "Nội dung"],
                                ["students", "Học viên"],
                                ["requests", "Yêu cầu học"],
                            ].map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    aria-pressed={tab === key}
                                    onClick={() => setParams({ tab: key })}
                                >
                                    {label}
                                </button>
                            ))}
                        </nav>
                        {tab === "overview" ? (
                            <div className="aw-grid">
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Giới thiệu khóa học</h2>
                                        <FileText size={18} />
                                    </div>
                                    <p className="aw-muted whitespace-pre-wrap break-words">
                                        {course.description ||
                                            "Chưa có mô tả cho khóa học này."}
                                    </p>
                                </section>
                                <section className="aw-panel">
                                    <div className="aw-section-title">
                                        <h2>Thông tin quản lý</h2>
                                    </div>
                                    <dl className="aw-facts">
                                        <div>
                                            <dt>Giáo viên</dt>
                                            <dd>
                                                <Link
                                                    className="aw-text-link"
                                                    to={`/admin/users/${course.teacherId}`}
                                                >
                                                    {course.teacher.name}
                                                </Link>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>Thời hạn</dt>
                                            <dd>
                                                {duration(
                                                    course.durationMonths,
                                                )}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>Ngày tạo</dt>
                                            <dd>{date(course.createdAt)}</dd>
                                        </div>
                                        <div>
                                            <dt>Cập nhật</dt>
                                            <dd>{date(course.updatedAt)}</dd>
                                        </div>
                                    </dl>
                                    <Link
                                        className="aw-text-link"
                                        to={`/admin/logs?entity=course&entityId=${id}`}
                                    >
                                        Lịch sử quản trị khóa học →
                                    </Link>
                                </section>
                            </div>
                        ) : (
                            <CourseRows
                                key={`${tab}-${course.updatedAt}`}
                                id={id}
                                tab={tab}
                            />
                        )}
                    </>
                )}
            </DataState>
            {modal === "edit" && (
                <CourseEditor
                    course={course}
                    onClose={() => setModal(null)}
                    onSaved={saved}
                />
            )}
            {modal === "archive" && (
                <ArchiveDialog
                    entity="course"
                    record={course}
                    onClose={() => setModal(null)}
                    onSaved={saved}
                />
            )}
        </Page>
    );
}
export default function AdminCourseDetailPage() {
    const { id } = useParams();
    return <CourseDetail key={id} id={id} />;
}
