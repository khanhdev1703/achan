const errorMiddleware = (err, req, res, next) => {
    const isMalformedId =
        err?.code === "P2023" ||
        /Malformed ObjectID|Inconsistent column data/i.test(
            err?.message || ""
        );

    if (isMalformedId) {
        return res.status(400).json({
            success: false,
            message: "ID không hợp lệ.",
        });
    }

    if (err?.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Không tìm thấy dữ liệu.",
        });
    }

    const statusCode = err.statusCode || 500;

    if (statusCode >= 500) {
        console.error(err);
    }

    const body = {
        success: false,
        message:
            statusCode >= 500
                ? "Đã xảy ra lỗi máy chủ"
                : err.message,
    };

    // Mã lỗi do nghiệp vụ đặt (vd. phiên đăng nhập hết hiệu lực) để
    // client phân biệt được với lỗi mạng hay lỗi máy chủ.
    if (err.isOperational && err.code) {
        body.code = err.code;
    }

    res.status(statusCode).json(body);
};

export default errorMiddleware;
