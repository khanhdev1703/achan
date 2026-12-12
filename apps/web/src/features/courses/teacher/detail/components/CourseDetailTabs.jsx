import { NavLink } from "react-router-dom";
import { BookOpen, Gift, LayoutDashboard, Users } from "lucide-react";

const TABS = [
    {
        path: "",
        label: "Tổng quan",
        icon: LayoutDashboard,
        end: true,
    },
    {
        path: "/lessons",
        label: "Bài học",
        icon: BookOpen,
    },
    {
        path: "/students",
        label: "Học viên",
        icon: Users,
    },
    {
        path: "/gifts",
        label: "Quà tặng",
        icon: Gift,
    },
];

const CourseDetailTabs = ({ courseId }) => {
    return (
        <div className="border-b border-[var(--line)] bg-[var(--surface)]">
            <nav
                className={[
                    "flex",
                    "min-w-0",
                    "gap-1",
                    "overflow-x-auto",
                    "px-2 sm:px-3",

                    // Hide scrollbar
                    "[scrollbar-width:none]",
                    "[&::-webkit-scrollbar]:hidden",

                    // Desktop
                    "lg:px-5",
                    "lg:gap-2",
                ].join(" ")}
            >
                {TABS.map(({ icon: Icon, ...tab }) => (
                    <NavLink
                        key={tab.path}
                        to={`/teacher/courses/${courseId}${tab.path}`}
                        end={tab.end}
                        className={({ isActive }) =>
                            [
                                // Layout
                                "relative inline-flex flex-1 shrink-0 items-center justify-center gap-1 sm:flex-none sm:gap-2",
                                "px-1 sm:px-3",
                                "py-3",

                                // Typography
                                "text-[13px] font-medium",
                                "whitespace-nowrap",

                                // Transition
                                "transition-colors duration-150",

                                // Mobile touch target
                                "min-h-11",

                                // Active / inactive
                                isActive
                                    ? "text-[var(--brand-text)]"
                                    : ["text-[var(--muted)]", "hover:text-[var(--ink-2)]"].join(
                                          " ",
                                      ),

                                // Active underline
                                "after:absolute",
                                "after:bottom-0",
                                "after:left-2",
                                "after:right-2",
                                "after:h-0.5",
                                "after:rounded-t-full",
                                "after:transition-opacity",
                                isActive
                                    ? "after:bg-[var(--brand-solid)] after:opacity-100"
                                    : "after:bg-transparent after:opacity-0",
                            ].join(" ")
                        }
                    >
                        <Icon size={16} strokeWidth={1.9} className="hidden size-3.5 shrink-0 min-[410px]:block sm:size-4" aria-hidden="true" />
                        {tab.label}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
};

export default CourseDetailTabs;
