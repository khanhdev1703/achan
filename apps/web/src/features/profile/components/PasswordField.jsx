import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordField({
    label,
    hint,
    name,
    value,
    onChange,
    disabled,
    readOnly = false,
    autoComplete = "new-password",
}) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    return (
        <div className="min-w-0">
            <label
                htmlFor={id}
                className="mb-2 block text-sm font-semibold text-[var(--ink)]"
            >
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    name={name}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    disabled={disabled}
                    readOnly={readOnly}
                    required={!readOnly}
                    autoComplete={autoComplete}
                    spellCheck={false}
                    autoCapitalize="none"
                    aria-describedby={hint ? `${id}-hint` : undefined}
                    className="min-h-12 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] py-3 pl-3 pr-14 text-base text-[var(--ink)] outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand-soft)] disabled:opacity-60"
                />
                <button
                    type="button"
                    onClick={() => setVisible((current) => !current)}
                    disabled={disabled}
                    aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`}
                    aria-pressed={visible}
                    className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
                >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
            </div>
            {hint && (
                <p
                    id={`${id}-hint`}
                    className="mt-2 text-xs leading-5 text-[var(--muted)]"
                >
                    {hint}
                </p>
            )}
        </div>
    );
}
