import {
    BookOpen,
    Archive,
    Database,
    History,
    KeyRound,
    LayoutDashboard,
    Users,
} from "lucide-react";

export const adminDashboardItem = {
    label: "Tổng quan",
    path: "/admin",
    icon: LayoutDashboard,
    end: true,
};
export const adminWorkspaceItems = [
    adminDashboardItem,
    { label: "Người dùng", path: "/admin/users", icon: Users },
    { label: "Phiên đăng nhập", path: "/admin/sessions", icon: KeyRound },
    { label: "Khóa học", path: "/admin/courses", icon: BookOpen },
    { label: "Nhật ký quản trị", path: "/admin/logs", icon: History },
    { label: "Sao lưu dữ liệu", path: "/admin/backups", icon: Archive },
    { label: "Dữ liệu nâng cao", path: "/admin/advanced", icon: Database },
];
const collections = [
    ["user", "Người dùng"],
    ["course", "Khóa học"],
    ["lesson", "Bài học"],
    ["lessonDocument", "Tài liệu bài học"],
    ["enrollment", "Ghi danh"],
    ["enrollmentRequest", "Yêu cầu học"],
    ["lessonProgress", "Tiến độ bài học"],
    ["studyActivity", "Hoạt động học tập"],
    ["quiz", "Đề trắc nghiệm"],
    ["question", "Câu hỏi"],
    ["questionOption", "Lựa chọn đáp án"],
    ["quizAttempt", "Lượt làm bài"],
    ["quizAnswer", "Đáp án đã nộp"],
    ["certificate", "Chứng nhận"],
    ["notification", "Thông báo"],
];
export default collections.map(([key, label]) => ({
    key,
    label,
    path: `/admin/data/${key}`,
    icon: Database,
}));
