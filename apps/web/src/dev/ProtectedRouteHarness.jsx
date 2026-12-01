import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import ProtectedRoute from "@/app/routes/ProtectedRoute.jsx";
import apiClient from "@/lib/apiClient.js";
import useAuthStore from "@/stores/authStore.js";
import "@/styles/index.css";

// Mọi request đều hỏng như khi mất mạng: không có response, nên
// ProtectedRoute phải giữ phiên và hiện màn thử lại.
apiClient.defaults.adapter = (config) =>
    Promise.reject(
        Object.assign(new Error("Network Error"), {
            config,
            isAxiosError: true,
        })
    );

useAuthStore.setState({ accessToken: "harness-token" });

const Harness = () => (
    <MemoryRouter initialEntries={["/"]}>
        <Routes>
            <Route element={<ProtectedRoute />}>
                <Route
                    index
                    element={
                        <div className="p-6 text-sm text-[var(--ink)]">
                            Nội dung được bảo vệ
                        </div>
                    }
                />
            </Route>

            <Route
                path="/login"
                element={
                    <div className="p-6 text-sm text-[var(--ink)]">
                        Trang đăng nhập
                    </div>
                }
            />
        </Routes>
    </MemoryRouter>
);

createRoot(document.getElementById("root")).render(
    <Harness />
);
