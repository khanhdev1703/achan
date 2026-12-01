import { useEffect, useRef } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Link } from "react-router-dom";

export function Page({ title, description, action, back, children }) {
    return (
        <div className="aw-page">
            {back && (
                <Link className="aw-back" to={back.href}>
                    <ArrowLeft size={17} />
                    {back.label}
                </Link>
            )}
            <div className="aw-heading">
                <div className="min-w-0">
                    <p className="aw-eyebrow">ACHAN / QUẢN TRỊ</p>
                    <h1>{title}</h1>
                    {description && (
                        <p className="aw-description">{description}</p>
                    )}
                </div>
                {action}
            </div>
            {children}
        </div>
    );
}

export function Button({
    children,
    variant = "default",
    className = "",
    ...props
}) {
    return (
        <button
            type="button"
            className={`aw-button aw-button-${variant} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function Badge({ children, tone = "neutral" }) {
    return <span className={`aw-badge aw-badge-${tone}`}>{children}</span>;
}

export function DataState({ loading, error, reload, empty, children }) {
    if (loading)
        return (
            <div
                role="status"
                aria-label="Đang tải dữ liệu"
                className="aw-skeleton"
            >
                <div />
                <div />
                <div />
            </div>
        );
    if (error)
        return (
            <div className="aw-empty" role="alert">
                <p>{error}</p>
                <Button onClick={reload}>Thử lại</Button>
            </div>
        );
    if (empty)
        return (
            <div className="aw-empty">
                <Search size={28} />
                <h2>Chưa có dữ liệu phù hợp</h2>
                <p>Thử thay đổi từ khóa hoặc bộ lọc.</p>
            </div>
        );
    return children;
}

export function Pagination({ data, onPage }) {
    if (!data) return null;
    return (
        <div className="aw-pagination">
            <span>
                {data.total} kết quả · Trang {data.page}/{data.totalPages}
            </span>
            <div className="flex gap-2">
                <Button
                    aria-label="Trang trước"
                    disabled={data.page <= 1}
                    onClick={() => onPage(data.page - 1)}
                >
                    <ChevronLeft size={18} />
                </Button>
                <Button
                    aria-label="Trang sau"
                    disabled={data.page >= data.totalPages}
                    onClick={() => onPage(data.page + 1)}
                >
                    <ChevronRight size={18} />
                </Button>
            </div>
        </div>
    );
}

export function SearchBox({ value, onChange, placeholder = "Tìm kiếm…" }) {
    return (
        <label className="aw-search">
            <Search size={18} />
            <input
                aria-label={placeholder}
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
            />
        </label>
    );
}

export function Metric({ icon: Icon, label, value, hint, href }) {
    const content = (
        <>
            <div className="aw-metric-top">
                <span>{label}</span>
                {Icon && <Icon size={19} />}
            </div>
            <strong>{value ?? "—"}</strong>
            {hint && <small>{hint}</small>}
        </>
    );
    return href ? (
        <Link to={href} className="aw-metric">
            {content}
        </Link>
    ) : (
        <div className="aw-metric">{content}</div>
    );
}

export function Modal({ title, onClose, busy, children }) {
    const ref = useRef(null);
    const previousFocus = useRef(null);
    useEffect(() => {
        previousFocus.current = document.activeElement;
        const dialog = ref.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
            previousFocus.current?.focus();
        };
    }, []);
    return (
        <dialog
            ref={ref}
            className="aw-dialog"
            aria-labelledby="aw-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onClose();
            }}
        >
            <div className="aw-dialog-heading">
                <h2 id="aw-dialog-title">{title}</h2>
                <Button aria-label="Đóng" disabled={busy} onClick={onClose}>
                    <X size={20} />
                </Button>
            </div>
            {children}
        </dialog>
    );
}

export function Field({ label, children, hint }) {
    return (
        <label className="aw-field">
            <span>{label}</span>
            {children}
            {hint && <small>{hint}</small>}
        </label>
    );
}
