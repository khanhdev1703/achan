import { useState } from "react";

import getUrl from "@/lib/getUrl.js";

const DEFAULT_COVER = "/images/course-default-cover.png";

export default function CourseThumbnail({
    src,
    alt = "",
    className = "",
    ...imgProps
}) {
    const [failedSrc, setFailedSrc] = useState(null);

    const url = src && failedSrc !== src ? getUrl(src) : DEFAULT_COVER;

    return (
        <img
            src={url}
            alt={alt}
            className={className}
            onError={() => setFailedSrc(src || DEFAULT_COVER)}
            {...imgProps}
        />
    );
}
