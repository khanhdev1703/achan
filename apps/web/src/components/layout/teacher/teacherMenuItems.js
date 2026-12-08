import { BookOpen } from "lucide-react";

const teacherMenuItems = [
    {
        section: "Giảng dạy",
        items: [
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
