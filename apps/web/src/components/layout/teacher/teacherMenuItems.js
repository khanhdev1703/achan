import { BookOpen, Inbox } from "lucide-react";

const teacherMenuItems = [
    {
        section: "Giảng dạy",
        items: [
            {
                label: "Yêu cầu học",
                path: "/teacher/notifications",
                icon: Inbox,
                end: true,
                isShowMenu: true,
            },
            {
                label: "Khóa học",
                path: "/teacher/courses",
                icon: BookOpen,
                end: false,
                isShowMenu: true,
            },
        ],
    },

];

export default teacherMenuItems;
