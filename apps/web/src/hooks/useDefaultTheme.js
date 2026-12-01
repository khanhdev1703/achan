import { useLayoutEffect } from "react";

import { DEFAULT_THEME } from "@/lib/themes.js";
import useThemeStore from "@/stores/themeStore.js";

// Trang công khai luôn hiển thị bảng màu mặc định và không ghi đè bảng màu
// người dùng đã chọn ở những trang cần đăng nhập.
const useDefaultTheme = () => {
    const previewTheme = useThemeStore((state) => state.previewTheme);
    const restoreTheme = useThemeStore((state) => state.restoreTheme);

    useLayoutEffect(() => {
        previewTheme(DEFAULT_THEME);

        return restoreTheme;
    }, [previewTheme, restoreTheme]);
};

export default useDefaultTheme;
