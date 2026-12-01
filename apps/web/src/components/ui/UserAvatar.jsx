import { useState } from "react";
import { DEFAULT_AVATAR_URL, resolveAvatarUrl } from "@/features/profile/avatars.js";

export default function UserAvatar({
    user,
    src = user?.avatar,
    name = user?.fullName || user?.name,
    alt = "",
    className = "h-10 w-10 rounded-full text-sm",
}) {
    const source = resolveAvatarUrl(typeof src === "string" ? src.trim() : "") || DEFAULT_AVATAR_URL;
    const [failedSources, setFailedSources] = useState(() => new Set());
    const imageSource = !failedSources.has(source)
        ? source
        : !failedSources.has(DEFAULT_AVATAR_URL) ? DEFAULT_AVATAR_URL : null;
    const initials = (name || "U")
        .trim().split(/\s+/).slice(-2)
        .map(part => part[0]).join("").toUpperCase() || "U";

    return (
        <span
            aria-hidden={alt ? undefined : true}
            role={alt ? "img" : undefined}
            aria-label={alt || undefined}
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)] ${className}`}
        >
            {imageSource ? (
                <img
                    src={imageSource}
                    alt=""
                    className="h-full w-full object-cover"
                    decoding="async"
                    onError={() => setFailedSources(previous => new Set(previous).add(imageSource))}
                />
            ) : initials}
        </span>
    );
}
