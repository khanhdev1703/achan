import { create } from "zustand";
import enrollmentApi from "@/features/enrollments/api.js";
import useNotificationStore from "@/stores/notificationStore.js";
import appToast from "@/lib/toast.js";

const useTeacherRequestStore = create((set, get) => ({
    accountId: null,
    requests: [],
    initialized: false,
    fetching: false,
    error: "",
    reviewingIds: [],
    revision: 0,

    reset(accountId) {
        set((state) => ({
            accountId,
            requests: [],
            initialized: false,
            fetching: false,
            error: "",
            reviewingIds: [],
            revision: state.revision + 1,
        }));
    },

    async refresh() {
        const accountId = get().accountId;
        if (!accountId) return;
        const revision = get().revision + 1;
        set({ revision, fetching: true });
        try {
            const response = await enrollmentApi.getRequests();
            if (get().revision !== revision || get().accountId !== accountId) return;
            set({
                requests: (response.data || []).filter((item) => item.status !== "CANCELLED"),
                initialized: true,
                error: "",
            });
        } catch (error) {
            if (get().revision !== revision || get().accountId !== accountId) return;
            set({
                error:
                    error?.response?.data?.message || "Không tải được yêu cầu. Vui lòng thử lại.",
            });
        } finally {
            if (get().revision === revision) set({ fetching: false });
        }
    },

    async review(request, decision, durationMonths) {
        if (get().reviewingIds.includes(request.id)) return false;
        const accountId = get().accountId;
        set((state) => ({
            reviewingIds: [...state.reviewingIds, request.id],
            revision: state.revision + 1,
            fetching: false,
        }));
        try {
            const response = await enrollmentApi.reviewRequest(request, decision, durationMonths);
            if (get().accountId !== accountId) return false;
            set((state) => ({
                requests: state.requests.map((item) =>
                    item.id === request.id ? { ...item, ...response.data.request } : item,
                ),
                revision: state.revision + 1,
                fetching: false,
            }));
            useNotificationStore.getState().fetchUnreadCount({ force: true });
            appToast.success(
                decision === "APPROVED"
                    ? `Đã duyệt ${request.type === "RENEW" ? "gia hạn" : "đăng ký"} cho ${request.student?.name || "học sinh"}.`
                    : `Đã từ chối yêu cầu của ${request.student?.name || "học sinh"}.`,
            );
            window.dispatchEvent(
                new CustomEvent("teacher-enrollment-reviewed", {
                    detail: { courseId: request.courseId },
                }),
            );
            return response.data;
        } catch (error) {
            if (get().accountId !== accountId) return false;
            appToast.error(
                error?.response?.data?.message || "Không xử lý được yêu cầu. Vui lòng thử lại.",
            );
            await get().refresh();
            return false;
        } finally {
            if (get().accountId === accountId)
                set((state) => ({
                    reviewingIds: state.reviewingIds.filter((id) => id !== request.id),
                }));
        }
    },
}));

export default useTeacherRequestStore;
