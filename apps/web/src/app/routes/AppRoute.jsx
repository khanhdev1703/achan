import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "@/app/routes/ProtectedRoute.jsx";
import GuestRoute from "@/app/routes/GuestRoute.jsx";
import RoleRoute from "@/app/routes/RoleRoute.jsx";

import Loading from "@/components/ui/Loading.jsx";
import ProfileLayout from "@/features/profile/components/ProfileLayout.jsx";

const StudentLayout = lazy(
    () => import("@/components/layout/student/StudentLayout.jsx")
);
const TeacherLayout = lazy(
    () => import("@/components/layout/teacher/TeacherLayout.jsx")
);
const AdminLayout = lazy(
    () => import("@/components/layout/admin/AdminLayout.jsx")
);

const LoginPage = lazy(
    () => import("@/features/auth/pages/LoginPage.jsx")
);
const RegisterPage = lazy(
    () => import("@/features/auth/pages/RegisterPage.jsx")
);
const LandingPage = lazy(
    () => import("@/features/landing/LandingPage.jsx")
);

const StudentCoursesPage = lazy(
    () => import("@/features/courses/student/StudentCoursesPage.jsx")
);
const StudentCourseDetailPage = lazy(
    () => import("@/features/courses/student/StudentCourseDetailPage.jsx")
);
const ExplorePage = lazy(
    () => import("@/features/courses/explore/ExplorePage.jsx")
);
const ExploreCourseDetailPage = lazy(
    () => import("@/features/courses/explore/ExploreCourseDetailPage.jsx")
);
const StudentCourseGiftsPage = lazy(
    () => import("@/features/course-gifts/pages/StudentCourseGiftsPage.jsx")
);
const TeacherCourseGiftsPage = lazy(
    () => import("@/features/course-gifts/pages/TeacherCourseGiftsPage.jsx")
);
const CoursesPage = lazy(
    () => import("@/features/courses/teacher/pages/CoursesPage.jsx")
);
const CourseCreatePage = lazy(
    () => import("@/features/courses/teacher/pages/CourseCreatePage.jsx")
);
const CourseDetailPage = lazy(
    () => import("@/features/courses/teacher/detail/CourseDetailPage.jsx")
);
const CourseOverviewPage = lazy(
    () =>
        import(
            "@/features/courses/teacher/detail/overview/CourseOverviewPage.jsx"
        )
);

const CourseLessonsPage = lazy(
    () => import("@/features/lessons/pages/CourseLessonsPage.jsx")
);
const LessonCreatePage = lazy(
    () => import("@/features/lessons/pages/LessonCreatePage.jsx")
);
const LessonDetailPage = lazy(
    () => import("@/features/lessons/pages/LessonDetailPage.jsx")
);

const CourseEnrollmentsPage = lazy(
    () => import("@/features/enrollments/pages/CourseEnrollmentsPage.jsx")
);

const StudentNotifications = lazy(
    () => import("@/features/notifications/pages/StudentNotifications.jsx")
);

const StudentProfile = lazy(
    () => import("@/features/profile/pages/StudentProfile.jsx")
);
const PersonalProfilePage = lazy(
    () => import("@/features/profile/pages/PersonalProfilePage.jsx")
);
const ChangePasswordPage = lazy(
    () => import("@/features/profile/pages/ChangePasswordPage.jsx")
);
const HelpPage = lazy(
    () => import("@/features/profile/pages/HelpPage.jsx")
);
const TeacherProfile = lazy(
    () => import("@/features/profile/pages/TeacherProfile.jsx")
);
const AdminProfilePage = lazy(
    () => import("@/features/profile/pages/AdminProfilePage.jsx")
);

const AdminDashboardPage = lazy(
    () => import("@/features/admin/pages/AdminDashboardPage.jsx")
);
const AdminTablePage = lazy(
    () => import("@/features/admin/pages/AdminTablePage.jsx")
);
const AdminUsersPage = lazy(() => import("@/features/admin/pages/AdminUsersPage.jsx"));
const AdminUserDetailPage = lazy(() => import("@/features/admin/pages/AdminUserDetailPage.jsx"));
const AdminCoursesPage = lazy(() => import("@/features/admin/pages/AdminCoursesPage.jsx"));
const AdminCourseDetailPage = lazy(() => import("@/features/admin/pages/AdminCourseDetailPage.jsx"));
const AdminLogsPage = lazy(() => import("@/features/admin/pages/AdminLogsPage.jsx"));
const AdminSessionsPage = lazy(
    () => import("@/features/admin/pages/AdminSessionsPage.jsx")
);
const AdminAdvancedPage = lazy(() => import("@/features/admin/pages/AdminAdvancedPage.jsx"));
const AdminBackupsPage = lazy(() => import("@/features/admin/pages/AdminBackupsPage.jsx"));

const AppRoute = () => {
    return (
        <Suspense
            fallback={<Loading text="Đang tải trang..." />}
        >
            <Routes>
                <Route
                    path="/"
                    element={<LandingPage />}
                />

                <Route element={<GuestRoute />}>
                    <Route
                        path="/login"
                        element={<LoginPage />}
                    />

                    <Route
                        path="/register"
                        element={<RegisterPage />}
                    />
                </Route>

                <Route element={<ProtectedRoute />}>
                    <Route
                        element={
                            <RoleRoute
                                allowedRoles={["STUDENT"]}
                            />
                        }
                    >
                        <Route
                            path="/student"
                            element={<StudentLayout />}
                        >
                            <Route
                                index
                                element={
                                    <Navigate
                                        to="courses"
                                        replace
                                    />
                                }
                            />

                            <Route
                                path="courses"
                                element={<StudentCoursesPage />}
                            />

                            <Route
                                path="courses/:courseId"
                                element={<StudentCourseDetailPage />}
                            />
                            <Route path="courses/:courseId/gifts" element={<StudentCourseGiftsPage />} />

                            <Route
                                path="explore"
                                element={<ExplorePage />}
                            />

                            <Route
                                path="explore/:courseId"
                                element={<ExploreCourseDetailPage />}
                            />

                            <Route
                                path="explore/:courseId/learn"
                                element={<StudentCourseDetailPage />}
                            />

                            <Route
                                path="notifications"
                                element={<StudentNotifications />}
                            />

                            <Route path="profile" element={<ProfileLayout />}>
                                <Route index element={<StudentProfile />} />
                                <Route path="personal" element={<PersonalProfilePage />} />
                                <Route path="password" element={<ChangePasswordPage />} />
                                <Route path="help" element={<HelpPage />} />
                            </Route>

                            <Route
                                path="*"
                                element={
                                    <Navigate
                                        to="courses"
                                        replace
                                    />
                                }
                            />
                        </Route>
                    </Route>

                    <Route
                        element={
                            <RoleRoute
                                allowedRoles={["TEACHER"]}
                            />
                        }
                    >
                        <Route
                            path="/teacher"
                            element={<TeacherLayout />}
                        >
                            <Route
                                index
                                element={
                                    <Navigate
                                        to="courses"
                                        replace
                                    />
                                }
                            />

                            <Route
                                path="courses"
                                element={<CoursesPage />}
                            />

                            <Route
                                path="courses/create"
                                element={<CourseCreatePage />}
                            />

                            <Route
                                path="courses/:courseId"
                                element={<CourseDetailPage />}
                            >
                                <Route
                                    index
                                    element={<CourseOverviewPage />}
                                />

                                <Route
                                    path="lessons"
                                    element={<CourseLessonsPage />}
                                />

                                <Route
                                    path="lessons/create"
                                    element={<LessonCreatePage />}
                                />

                                <Route
                                    path="lessons/:lessonId"
                                    element={<LessonDetailPage />}
                                />

                                <Route
                                    path="students"
                                    element={<CourseEnrollmentsPage />}
                                />
                                <Route path="gifts" element={<TeacherCourseGiftsPage />} />
                            </Route>

                            <Route
                                path="notifications"
                                element={<Navigate to="/teacher/courses" replace />}
                            />

                            <Route path="profile" element={<ProfileLayout />}>
                                <Route index element={<TeacherProfile />} />
                                <Route path="password" element={<ChangePasswordPage />} />
                                <Route path="personal" element={<PersonalProfilePage />} />
                            </Route>

                            <Route
                                path="*"
                                element={
                                    <Navigate
                                        to="courses"
                                        replace
                                    />
                                }
                            />
                        </Route>
                    </Route>

                    <Route
                        element={
                            <RoleRoute
                                allowedRoles={["ADMIN"]}
                            />
                        }
                    >
                        <Route
                            path="/admin"
                            element={<AdminLayout />}
                        >
                            <Route
                                index
                                element={<AdminDashboardPage />}
                            />

                            <Route path="users" element={<AdminUsersPage />} />
                            <Route path="users/:id" element={<AdminUserDetailPage />} />
                            <Route path="sessions" element={<AdminSessionsPage />} />
                            <Route path="courses" element={<AdminCoursesPage />} />
                            <Route path="courses/:id" element={<AdminCourseDetailPage />} />
                            <Route path="logs" element={<AdminLogsPage />} />
                            <Route path="profile" element={<ProfileLayout />}>
                                <Route index element={<AdminProfilePage />} />
                                <Route path="personal" element={<PersonalProfilePage />} />
                                <Route path="password" element={<ChangePasswordPage />} />
                            </Route>
                            <Route path="advanced" element={<AdminAdvancedPage />} />
                            <Route path="backups" element={<AdminBackupsPage />} />

                            <Route
                                path="data/:tableKey"
                                element={<AdminTablePage />}
                            />

                            <Route
                                path="*"
                                element={
                                    <Navigate
                                        to="/admin"
                                        replace
                                    />
                                }
                            />
                        </Route>
                    </Route>
                </Route>
            </Routes>
        </Suspense>
    );
};

export default AppRoute;
