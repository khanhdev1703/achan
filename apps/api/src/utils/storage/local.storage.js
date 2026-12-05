import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

import AppError from "../appError.js";

// Client tự khai cả tên tệp lẫn MIME, còn static server chọn Content-Type
// theo phần mở rộng đã lưu.
const EXTENSION_BY_MIME = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
    "audio/mpeg": ".mp3",
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        ".docx",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation":
        ".pptx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
};

const extensionFor = (file) => {
    const extension = EXTENSION_BY_MIME[file.mimetype];

    if (!extension) {
        throw new AppError("Định dạng tệp không được hỗ trợ.", 400);
    }

    return extension;
};

const upload = async (
    file,
    folder = "courses"
) => {
    if (!file) {
        throw new Error(
            "Không có file để upload."
        );
    }

    const uploadDir = path.join(
        process.cwd(),
        "uploads",
        folder
    );

    await fs.mkdir(uploadDir, {
        recursive: true,
    });

    const extension = extensionFor(file);

    const filename =
        `${crypto.randomUUID()}${extension}`;

    const filePath = path.join(
        uploadDir,
        filename
    );

    // ==========================================
    // File từ memoryStorage
    // ==========================================

    if (file.buffer) {
        await fs.writeFile(
            filePath,
            file.buffer
        );
    }

    // ==========================================
    // File từ diskStorage
    // ==========================================

    else if (file.path) {
        await fs.rename(
            file.path,
            filePath
        );
    }

    // ==========================================
    // Invalid file
    // ==========================================

    else {
        throw new Error(
            "File không có buffer hoặc path."
        );
    }

    return {
        filename,

        path: filePath,

        url: `/uploads/${folder}/${filename}`,
    };
};

const remove = async (url) => {
    if (!url) {
        return;
    }

    const relativePath =
        url.replace(/^\/+/, "");

    const filePath = path.join(
        process.cwd(),
        relativePath
    );

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

export default {
    upload,
    remove,
};
