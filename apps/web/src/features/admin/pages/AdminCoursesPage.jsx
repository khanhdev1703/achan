import { useState } from "react";
import { ArrowUpRight, BookOpen, Plus, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    Badge,
    Button,
    DataState,
    Page,
    Pagination,
    SearchBox,
} from "../components/WorkspaceUI.jsx";
import { CourseEditor } from "../components/WorkspaceForms.jsx";
import { duration, money, useAdminData } from "../workspace.js";

export default function AdminCoursesPage() {
    const [params, setParams] = useSearchParams();
    const [creating, setCreating] = useState(false);
    const navigate = useNavigate();
    const state = useAdminData(`courses?${params.toString()}`);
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
            title="Khóa học"
            description="Theo dõi nội dung, giáo viên phụ trách và học viên trên toàn hệ thống."
            action={
                <Button variant="primary" onClick={() => setCreating(true)}>
                    <Plus size={17} />
                    Tạo khóa học
                </Button>
            }
        >
            <div className="aw-toolbar">
                <SearchBox
                    value={params.get("q") || ""}
                    onChange={(value) => update("q", value)}
                    placeholder="Tìm theo tên khóa học"
                />
                <div className="aw-filter-row">
                    <select
                        className="aw-select"
                        aria-label="Trạng thái đăng ký"
                        value={params.get("status") || ""}
                        onChange={(event) =>
                            update("status", event.target.value)
                        }
                    >
                        <option value="">Mở và đóng</option>
                        <option value="open">Đang mở</option>
                        <option value="closed">Đang đóng</option>
                    </select>
                    <select
                        className="aw-select"
                        aria-label="Trạng thái lưu trữ"
                        value={params.get("state") || "active"}
                        onChange={(event) =>
                            update("state", event.target.value)
                        }
                    >
                        <option value="active">Chưa lưu trữ</option>
                        <option value="archived">Đã lưu trữ</option>
                        <option value="all">Mọi trạng thái</option>
                    </select>
                </div>
            </div>
            {params.get("teacherId") && (
                <div className="aw-note flex items-center justify-between gap-2">
                    Đang lọc theo giáo viên phụ trách.
                    <Button
                        aria-label="Bỏ lọc giáo viên"
                        onClick={() => update("teacherId", "")}
                    >
                        <X size={17} />
                    </Button>
                </div>
            )}
            <DataState {...state} empty={state.data?.items.length === 0}>
                <div className="aw-cards">
                    {state.data?.items.map((course) => (
                        <Link
                            className="aw-card"
                            key={course.id}
                            to={`/admin/courses/${course.id}`}
                        >
                            <div className="aw-card-top">
                                <span className="aw-avatar">
                                    <BookOpen size={20} />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <h2>{course.title}</h2>
                                    <p>{course.teacher.name}</p>
                                </div>
                                <ArrowUpRight
                                    size={17}
                                    className="shrink-0 text-[var(--muted)]"
                                />
                            </div>
                            <div className="mb-4 flex flex-wrap gap-2">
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
                                <Badge>{duration(course.durationMonths)}</Badge>
                            </div>
                            <dl className="aw-facts">
                                <div>
                                    <dt>Bài học</dt>
                                    <dd>{course._count.lessons}</dd>
                                </div>
                                <div>
                                    <dt>Lượt ghi danh</dt>
                                    <dd>{course._count.enrollments}</dd>
                                </div>
                            </dl>
                            <div className="aw-card-footer">
                                <strong className="text-[var(--ink)]">
                                    {money(course.price)}

                                    {course.listPrice >
                                        course.price && (
                                        <span className="ml-2 text-xs font-normal text-[var(--faint)] line-through">
                                            {money(
                                                course.listPrice
                                            )}
                                        </span>
                                    )}
                                </strong>
                                <span>Xem chi tiết →</span>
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
                <CourseEditor
                    onClose={() => setCreating(false)}
                    onSaved={(course) => {
                        setCreating(false);
                        navigate(`/admin/courses/${course.id}`);
                    }}
                />
            )}
        </Page>
    );
}
