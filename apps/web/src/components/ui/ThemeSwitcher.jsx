import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronRight, Palette, X } from "lucide-react";

import { THEMES } from "@/lib/themes.js";
import useThemeStore from "@/stores/themeStore.js";

const Swatch = ({ colors }) => (
    <span className="flex shrink-0 overflow-hidden rounded-full border border-[var(--line)]">
        {colors.map((color) => (
            <span
                key={color}
                className="h-4 w-2.5"
                style={{ backgroundColor: color }}
            />
        ))}
    </span>
);

const ThemeList = ({ theme, onPick }) => (
    <div role="listbox" aria-label="Chọn giao diện" className="space-y-1">
        {THEMES.map((item) => {
            const active = item.id === theme;

            return (
                <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => onPick(item.id)}
                    className={[
                        "flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                        active
                            ? "bg-[var(--brand-soft)]"
                            : "hover:bg-[var(--surface-2)]",
                    ].join(" ")}
                >
                    <Swatch colors={item.swatch} />

                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-[var(--ink)]">
                            {item.label}
                        </span>

                        <span className="block truncate text-[12px] text-[var(--muted)]">
                            {item.hint}
                        </span>
                    </span>

                    {active && (
                        <Check
                            size={16}
                            strokeWidth={2.5}
                            className="shrink-0 text-[var(--brand-text)]"
                        />
                    )}
                </button>
            );
        })}
    </div>
);

const ProfileThemePicker = ({ theme, onPick, current, className }) => {
    const dialogRef = useRef(null);
    const titleId = useId();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    return (
        <div className={className}>
            <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => {
                    dialogRef.current.showModal();
                    setOpen(true);
                }}
                className="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
            >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-text)]"><Palette size={18} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-[var(--ink)]">Giao diện</span>
                    <span className="mt-0.5 block truncate text-[12px] text-[var(--muted)]">{current.label}</span>
                </span>
                <Swatch colors={current.swatch} />
                <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
            </button>
            <dialog
                ref={dialogRef}
                aria-labelledby={titleId}
                onClose={() => setOpen(false)}
                onClick={(event) => {
                    if (event.target !== dialogRef.current) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
                }}
                className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-xl open:flex backdrop:bg-black/40"
            >
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2">
                    <h2 id={titleId} className="text-sm font-semibold">Chọn giao diện</h2>
                    <button type="button" aria-label="Đóng chọn giao diện" onClick={() => dialogRef.current.close()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)]"><X size={19} /></button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
                    <ThemeList theme={theme} onPick={(id) => { onPick(id); dialogRef.current.close(); }} />
                </div>
            </dialog>
        </div>
    );
};

const ThemeSwitcher = ({ variant = "sidebar", className = "" }) => {
    const theme = useThemeStore((state) => state.theme);
    const setTheme = useThemeStore((state) => state.setTheme);

    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;

        const onPointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key === "Escape") setOpen(false);
        };

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    const current = THEMES.find((item) => item.id === theme) ?? THEMES[0];

    const pick = (id) => {
        setTheme(id);
        setOpen(false);
    };

    if (variant === "profile") {
        return <ProfileThemePicker theme={theme} current={current} onPick={setTheme} className={className} />;
    }

    if (variant === "appearance") {
        return (
            <div ref={rootRef} className={`relative ${className}`}>
                <div className="flex min-h-11 items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setOpen((value) => !value)}
                        aria-haspopup="listbox"
                        aria-expanded={open}
                        aria-label={`Chọn bảng màu. Giao diện: ${current.label}`}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-[var(--ink-2)] transition-colors hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                    >
                        <Palette size={19} strokeWidth={1.8} className="shrink-0" />
                        <span className="text-[13px] font-medium">Giao diện</span>
                    </button>

                </div>

                {open && (
                    <div className="absolute bottom-full left-0 z-50 mb-2 max-h-[60dvh] w-72 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl">
                        <p className="px-2 py-2 text-[12px] font-semibold text-[var(--muted)]">Chọn bảng màu</p>
                        <ThemeList theme={theme} onPick={pick} />
                    </div>
                )}
            </div>
        );
    }

    if (variant === "floating") {
        return (
            <div ref={rootRef} className={`relative ${className}`}>
                <button
                    type="button"
                    onClick={() => setOpen((value) => !value)}
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    aria-label="Chọn giao diện"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] shadow-sm transition-colors hover:border-[var(--brand)]/40 hover:bg-[var(--surface-2)] hover:text-[var(--brand-text)]"
                >
                    <Palette size={17} strokeWidth={2} />
                </button>

                {open && (
                    <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl">
                        <p className="px-2 pb-1.5 pt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                            Giao diện
                        </p>

                        <ThemeList theme={theme} onPick={pick} />
                    </div>
                )}
            </div>
        );
    }

    return (
        <div ref={rootRef} className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={`Giao diện: ${current.label}`}
                className="flex min-h-11 w-full items-center gap-2 rounded-button px-2.5 py-2 text-left text-[var(--ink-2)] transition-colors hover:bg-[var(--surface-2)]"
            >
                <Palette size={16} strokeWidth={2} className="shrink-0" />

                <span className="min-w-0 flex-1 truncate text-[12px] font-medium">
                    Giao diện
                </span>

                <Swatch colors={current.swatch} />
            </button>

            {open && (
                <div className="absolute bottom-full left-0 z-50 mb-2 w-72 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl">
                    <div className="flex items-center justify-between px-2 pb-1.5 pt-1">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                            Giao diện
                        </p>

                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Đóng"
                            className="flex h-11 w-11 items-center justify-center rounded-button text-[var(--faint)] transition-colors hover:text-[var(--ink)]"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    <ThemeList theme={theme} onPick={pick} />
                </div>
            )}
        </div>
    );
};

export default ThemeSwitcher;
