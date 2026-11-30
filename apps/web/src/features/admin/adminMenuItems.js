import { Folder, LayoutDashboard } from "lucide-react";

export const adminDashboardItem = {
    label: "Tổng quan",
    path: "/admin",
    icon: LayoutDashboard,
    end: true,
};

const collections = [
    { key: "certificate", label: "Certificate", hint: "Chứng nhận" },
    { key: "course", label: "Course", hint: "Khóa học" },
    { key: "enrollment", label: "Enrollment", hint: "Ghi danh" },
    {
        key: "enrollmentRequest",
        label: "EnrollmentRequest",
        hint: "Yêu cầu học",
    },
    { key: "lesson", label: "Lesson", hint: "Bài học" },
    {
        key: "lessonDocument",
        label: "LessonDocument",
        hint: "Tài liệu bài học",
    },
    {
        key: "lessonProgress",
        label: "LessonProgress",
        hint: "Tiến độ bài học",
    },
    { key: "notification", label: "Notification", hint: "Thông báo" },
    { key: "question", label: "Question", hint: "Câu hỏi" },
    {
        key: "questionOption",
        label: "QuestionOption",
        hint: "Lựa chọn đáp án",
    },
    { key: "quiz", label: "Quiz", hint: "Đề trắc nghiệm" },
    { key: "quizAnswer", label: "QuizAnswer", hint: "Đáp án đã nộp" },
    { key: "quizAttempt", label: "QuizAttempt", hint: "Lượt làm bài" },
    {
        key: "studyActivity",
        label: "StudyActivity",
        hint: "Hoạt động học tập",
    },
    { key: "user", label: "User", hint: "Người dùng" },
];

const adminCollectionItems = collections.map((item) => ({
    key: item.key,
    label: item.label,
    hint: item.hint,
    path: `/admin/data/${item.key}`,
    icon: Folder,
}));

export default adminCollectionItems;
