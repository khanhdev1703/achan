import { useEffect, useState } from "react";
import adminApi from "./api.js";

export const roles = {
    STUDENT: "Học sinh",
    TEACHER: "Giáo viên",
    ADMIN: "Quản trị viên",
};
export const requestStates = {
    PENDING: "Chờ duyệt",
    APPROVED: "Đã duyệt",
    REJECTED: "Từ chối",
    CANCELLED: "Đã hủy",
};
export const actions = {
    CREATE: "Tạo mới",
    UPDATE: "Cập nhật",
    ARCHIVE: "Lưu trữ",
    RESTORE: "Khôi phục",
    PASSWORD_CHANGE: "Đổi mật khẩu",
    PASSWORD_RESET: "Cấp lại mật khẩu",
    SESSION_REVOKE: "Thu hồi phiên",
    BACKUP_CREATE: "Tạo bản sao lưu",
    BACKUP_DELETE: "Xóa bản sao lưu",
    BACKUP_IMPORT: "Import bản sao lưu",
};
export const date = (value, time = false) =>
    value
        ? new Intl.DateTimeFormat("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
              dateStyle: "short",
              ...(time ? { timeStyle: "short" } : {}),
          }).format(new Date(value))
        : "—";
export const money = (value) =>
    value
        ? `${new Intl.NumberFormat("vi-VN").format(value * 1000)} ₫`
        : "Miễn phí";
export const duration = (value) =>
    value > 0 ? `${value} tháng` : "Không giới hạn";
export const expiry = (value) =>
    value && new Date(value).getUTCFullYear() >= 9999
        ? "Không giới hạn"
        : date(value);
export const errorMessage = (error) =>
    error?.response?.data?.message || "Không thể kết nối. Vui lòng thử lại.";
export const queryString = (params) =>
    new URLSearchParams(
        Object.entries(params).filter(
            ([, value]) => value !== undefined && value !== "",
        ),
    ).toString();

export const useAdminData = (path, advanced = false) => {
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        const read = advanced ? adminApi.read : adminApi.workspace;
        read(path, { signal: controller.signal }).then(
            (data) => {
                if (!controller.signal.aborted)
                    setResult({ path, revision, data });
            },
            (error) => {
                if (!controller.signal.aborted)
                    setResult({ path, revision, error: errorMessage(error) });
            },
        );
        return () => controller.abort();
    }, [path, revision, advanced]);
    const loading = result?.path !== path || result?.revision !== revision;
    return {
        data: loading ? null : result?.data,
        error: loading ? null : result?.error,
        loading,
        reload: () => setRevision((value) => value + 1),
    };
};
