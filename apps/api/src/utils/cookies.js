// Express chưa có cookie-parser; các cookie httpOnly được đọc trực tiếp
// từ header để không thêm dependency cho một phép tách chuỗi.
export const getCookie = (header, name) => {
    if (!header) {
        return null;
    }

    for (const part of header.split(";")) {
        const separator = part.indexOf("=");

        if (separator === -1) {
            continue;
        }

        if (part.slice(0, separator).trim() === name) {
            return decodeURIComponent(
                part.slice(separator + 1).trim()
            );
        }
    }

    return null;
};
