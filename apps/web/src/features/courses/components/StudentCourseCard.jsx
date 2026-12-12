// src/pages/student/courses/StudentCourseCard.jsx

import { useState } from "react";

import {
  CalendarDays,
  CircleCheck,
  CircleHelp,
  Clock3,
  Gift,
  LockKeyhole,
  Medal,
  Play,
  RotateCcw,
} from "lucide-react";

import { Link } from "react-router-dom";

import CertificateModal from "@/features/certificates/components/CertificateModal.jsx";
import CourseThumbnail from "@/features/courses/components/CourseThumbnail.jsx";

import formatDate from "@/lib/format/formatDate.js";

const getRemainingDays = (expiresAt) => {
  if (!expiresAt) return null;

  const expiry = new Date(expiresAt);

  if (Number.isNaN(expiry.getTime())) return null;

  return Math.ceil(
    (expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
};

const StudentCourseCard = ({ enrollment }) => {
  const course = enrollment?.course;
  const [certificateOpen, setCertificateOpen] = useState(false);

  if (!course) {
    return null;
  }

  // Course status:
  // true  = đang mở
  // false = tạm khoá
  const isLocked = !course.status;

  const completedLessons = course.completedLessons ?? 0;

  const totalLessons = course.totalLessons ?? 0;

  const progress =
    totalLessons > 0
      ? Math.min(
        100,
        Math.round((completedLessons / totalLessons) * 100)
      )
      : 0;

  const hasStarted = completedLessons > 0;

  const isCompleted =
    totalLessons > 0 && completedLessons >= totalLessons;

  const remainingDays = getRemainingDays(enrollment?.expiresAt);

  const isExpired =
    remainingDays !== null && remainingDays <= 0;

  const canOpen = !isLocked && !isExpired;

  const hasCertificate = Boolean(enrollment?.hasCertificate);

  // Khóa đã học xong thì luôn có đường vào chứng nhận:
  // chứng nhận chỉ được tạo khi học sinh mở trang này.
  const canViewCertificate = hasCertificate || isCompleted;

  const actionLabel = isCompleted
    ? "Xem lại"
    : hasStarted
      ? "Tiếp tục"
      : "Bắt đầu";

  const statusLabel = isExpired
    ? "Đã hết hạn"
    : isCompleted
      ? "Hoàn thành"
      : hasStarted
        ? "Đang học"
        : "Chưa bắt đầu";

  const statusTone = isExpired
    ? "text-[var(--accent)]"
    : isCompleted
      ? "text-[var(--success)]"
      : hasStarted
        ? "text-[var(--brand-text)]"
        : "text-[var(--muted)]";

  const expiringSoon =
    !isExpired &&
    remainingDays !== null &&
    remainingDays <= 7;

  const courseUrl = `/student/courses/${course.id}`;
  const giftCount = enrollment.giftCount ?? 0;
  const levelLabel = course.title?.match(/\b[A-C][12]\b/i)?.[0]?.toUpperCase()
    ?? (/cơ bản|cho người mới|sơ cấp|nhập môn/i.test(course.title ?? "") ? "Cơ bản" : null);

  return (
    <article className="grid grid-cols-1 gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-3 shadow-card transition-colors hover:border-[var(--brand)]/40 sm:grid-cols-[minmax(120px,28%)_minmax(0,1fr)] sm:gap-4 sm:p-4">
      <Link
        to={canOpen ? courseUrl : "#"}
        onClick={(event) => {
          if (!canOpen) {
            event.preventDefault();
          }
        }}
        aria-hidden="true"
        tabIndex={-1}
        className="relative aspect-video w-full overflow-hidden rounded-xl bg-[var(--brand-soft)] sm:aspect-auto sm:min-h-36 sm:w-auto sm:self-stretch sm:rounded-2xl"
      >
        <CourseThumbnail
          src={course.thumbnail}
          alt=""
          width={640}
          height={360}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {!canOpen && (
          <span className="absolute inset-0 bg-black/40" />
        )}

        {!canOpen && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex items-center gap-1 rounded-full bg-[var(--surface)]/95 px-2 py-1 text-[12px] font-semibold text-[var(--muted)] shadow-sm">
              <LockKeyhole size={11} strokeWidth={2} />

              {isExpired ? "Hết hạn" : "Tạm khoá"}
            </span>
          </span>
        )}
        {levelLabel && (
          <span className={`absolute bottom-2 left-2 max-w-[calc(100%_-_1rem)] truncate rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-bold leading-4 shadow-xs backdrop-blur-sm sm:text-[13px] ${isCompleted ? "text-[#0f6b45]" : "text-[#0f172a]"}`}>
            {levelLabel}
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to={canOpen ? courseUrl : "#"}
          onClick={(event) => {
            if (!canOpen) {
              event.preventDefault();
            }
          }}
          aria-label={course.title}
          className="flex min-h-11 min-w-0 flex-col items-stretch"
        >
          <h2
            className={[
              "line-clamp-2 text-[14px] font-semibold leading-5 tracking-tight text-[var(--ink)] sm:text-[16px] sm:leading-6",
              canOpen
                ? "transition-colors hover:text-[var(--brand-text)]"
                : "",
            ].join(" ")}
            title={course.title}
          >
            {course.title}
          </h2>
          <div className="mt-1 flex items-center justify-between gap-2 text-[12px] font-medium leading-5 sm:text-[13px]">
            <span className={isCompleted ? "text-[var(--success)]" : "text-[var(--muted)]"}>
              {completedLessons}/{totalLessons} bài
            </span>

            <span
              className={[
                "font-semibold tabular-nums",
                isCompleted
                  ? "text-[var(--success)]"
                  : "text-[var(--brand-text)]",
              ].join(" ")}
            >
              {progress}%
            </span>
          </div>
        </Link>

        <div
          role="progressbar"
          aria-label={`Tiến độ ${course.title}`}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--brand-soft)] sm:h-2"
        >
          <div
            className={[
              "h-full rounded-full transition-all duration-300",
              isCompleted
                ? "bg-[var(--success)]"
                : "bg-[var(--brand-solid)]",
            ].join(" ")}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2 flex items-start gap-1.5 text-[12px] leading-5 sm:text-[13px]">
          {isCompleted && !isExpired ? (
            <CircleCheck size={16} fill="var(--success)" stroke="var(--surface)" aria-hidden="true" className="mt-0.5 shrink-0" />
          ) : isLocked ? (
            <LockKeyhole size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--muted)]" />
          ) : hasStarted && !isExpired ? (
            <Clock3 size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--muted)]" />
          ) : (
            <CalendarDays size={15} aria-hidden="true" className={`mt-0.5 shrink-0 ${isExpired ? "text-[var(--accent)]" : "text-[var(--muted)]"}`} />
          )}

          <p className="min-w-0">
            <span className={["font-medium", statusTone].join(" ")}>
              {statusLabel}
            </span>

            {enrollment?.expiresAt && (
              <span
                className={[
                  "ml-1 inline-block",
                  isExpired || expiringSoon
                    ? "text-[var(--accent)]"
                    : "text-[var(--muted)]",
                ].join(" ")}
              >
                ·{" "}
                {isExpired
                  ? formatDate(enrollment.expiresAt)
                  : `Hạn ${formatDate(enrollment.expiresAt)}`}
                {expiringSoon
                  ? ` (còn ${remainingDays} ngày)`
                  : ""}
              </span>
            )}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          {isExpired ? (
            <span className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-3 text-[13px] font-semibold text-[var(--muted)]">
              <CircleHelp size={14} />

              <span className="truncate">
                Nhờ giáo viên gia hạn
              </span>
            </span>
          ) : isLocked ? (
            <span className="inline-flex h-11 min-w-0 flex-1 items-center justify-center rounded-full bg-[var(--surface-2)] px-3 text-[13px] font-semibold text-[var(--muted)]">
              Tạm khoá
            </span>
          ) : (
            <Link
              to={courseUrl}
              className={[
                "inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition sm:text-[14px]",
                isCompleted
                  ? "bg-[var(--success-soft)] text-[var(--success)] hover:bg-[var(--success-soft)]"
                  : "bg-[var(--brand-solid)] text-white hover:bg-[var(--brand-solid-hover)]",
              ].join(" ")}
            >
              {!isCompleted && (
                <Play
                  size={15}
                  strokeWidth={2.2}
                  fill="currentColor"
                  aria-hidden="true"
                />
              )}

              <span className="truncate">{actionLabel}</span>

              {isCompleted && (
                <RotateCcw size={16} strokeWidth={1.9} aria-hidden="true" />
              )}
            </Link>
          )}

          {giftCount > 0 && (
            <Link
              to={`${courseUrl}/gifts`}
              aria-label={`Quà của khóa ${course.title}, ${giftCount} quà đã nhận`}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] text-[var(--brand-text)] hover:bg-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
            >
              <span aria-hidden="true" className="relative inline-flex">
                <Gift size={20} aria-hidden="true" />
                <span className="pointer-events-none absolute -top-1.5 left-3 min-w-4 rounded-full bg-[var(--danger-solid)] px-1 text-center text-[10px] leading-4 font-semibold text-[var(--on-danger)] tabular-nums">
                  {giftCount > 99 ? "99+" : giftCount}
                </span>
              </span>
            </Link>
          )}
          {canViewCertificate && (
            <button
              type="button"
              onClick={() => setCertificateOpen(true)}
              aria-label="Xem chứng chỉ"
              title="Xem chứng chỉ"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--success)]/20 bg-[var(--success-soft)] text-[var(--success)] transition hover:border-[var(--success)]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--success)]"
            >
              <Medal size={21} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <CertificateModal
        open={certificateOpen}
        courseId={course.id}
        onClose={() => setCertificateOpen(false)}
      />
    </article>
  );
};

export default StudentCourseCard;
