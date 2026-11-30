import { useEffect } from "react";
import useAuthStore from "@/stores/authStore.js";
import useNotificationStore from "@/stores/notificationStore.js";
import useTeacherRequestStore from "@/stores/teacherRequestStore.js";

export default function useTeacherRequests() {
    const accountId = useAuthStore((state) => state.user?.id);
    useEffect(() => {
        const store = useTeacherRequestStore.getState();
        store.reset(accountId);
        const refresh = () => useTeacherRequestStore.getState().refresh();
        const initial = setTimeout(refresh, 0);
        const timer = setInterval(() => {
            if (document.visibilityState === "visible") refresh();
        }, 30000);
        const unsubscribe = useNotificationStore.subscribe((state, previous) => {
            if (
                state.incomingNonce !== previous.incomingNonce &&
                state.incomingEvent?.notification?.type === "ENROLLMENT_REQUEST"
            )
                refresh();
        });
        window.addEventListener("focus", refresh);
        window.addEventListener("enrollment-request-changed", refresh);
        return () => {
            clearTimeout(initial);
            clearInterval(timer);
            unsubscribe();
            window.removeEventListener("focus", refresh);
            window.removeEventListener("enrollment-request-changed", refresh);
            useTeacherRequestStore.getState().reset(null);
        };
    }, [accountId]);
}
