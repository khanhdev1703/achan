import { BookOpen, Users } from "lucide-react";
import { Link } from "react-router-dom";
import CourseThumbnail from "@/features/courses/components/CourseThumbnail.jsx";
import formatPrice, { getCoursePricing } from "@/lib/format/formatPrice.js";

export default function CourseCard({ course }) {
    const isOpen = course.status === true;
    const duration = Number(course.durationMonths);
    const pricing = getCoursePricing(course);
    return (
        <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-card transition hover:border-[var(--brand)]/40">
            <Link
                to={`/teacher/courses/${course.id}`}
                className="flex min-h-11 flex-1 items-start gap-3 p-4 sm:flex-col sm:gap-0 sm:p-0"
            >
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--brand-soft)] sm:aspect-[2/1] sm:h-auto sm:w-full sm:rounded-none">
                    <CourseThumbnail
                        src={course.thumbnail}
                        alt=""
                        width={640}
                        height={320}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                    />
                    <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[11px] font-semibold ${isOpen ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-[var(--accent-soft)] text-[var(--accent)]"}`}
                    >
                        {isOpen ? "Đang mở" : "Tạm khoá"}
                    </span>
                </div>
                <div className="min-w-0 w-full flex-1 sm:p-5">
                    <h2 className="line-clamp-2 break-words text-[15px] font-semibold leading-6 text-[var(--ink)] group-hover:text-[var(--brand-text)]">
                        {course.title}
                    </h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                            <BookOpen size={13} />
                            {course.lessonCount ?? 0} bài học
                        </span>
                        <span className="inline-flex items-center gap-1">
                            <Users size={13} />
                            {course.enrollmentCount ?? 0} học viên
                        </span>
                    </p>
                    <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[13px] font-semibold text-[var(--brand-text)]">
                        {formatPrice(pricing.price)}

                        {pricing.hasDiscount && (
                            <span className="text-[12px] font-normal text-[var(--faint)] line-through">
                                {formatPrice(pricing.listPrice)}
                            </span>
                        )}

                        <span className="font-normal text-[var(--muted)]">
                            · {duration > 0 ? `${duration} tháng` : "Không giới hạn"}
                        </span>
                    </p>
                </div>
            </Link>
        </article>
    );
}
