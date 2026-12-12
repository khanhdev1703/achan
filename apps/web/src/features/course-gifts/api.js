import apiClient from "@/lib/apiClient";

const base = "/course-gifts";
const course = (courseId) => `${base}/courses/${courseId}`;
const unwrap = (response) => response.data.data;

const courseGiftApi = {
    preview: (courseId, signal) => apiClient.get(`${course(courseId)}/preview`, { signal }).then(unwrap),
    received: (courseId, signal) => apiClient.get(`${course(courseId)}/received`, { signal }).then(unwrap),
    manage: (courseId, signal) => apiClient.get(`${course(courseId)}/manage`, { signal }).then(unwrap),
    publish: (courseId, form) => apiClient.post(`${course(courseId)}/manage`, form, { timeout: 0 }).then(unwrap),
    update: (courseId, giftId, form) => apiClient.patch(`${course(courseId)}/manage/${giftId}`, form, { timeout: 0 }).then(unwrap),
    remove: (courseId, giftId) => apiClient.delete(`${course(courseId)}/manage/${giftId}`),
    stop: (courseId, giftId) => apiClient.patch(`${course(courseId)}/manage/${giftId}/stop`),
    async file(giftId, { signal } = {}) {
        const { data } = await apiClient.get(`${base}/${giftId}/download`, { responseType: "blob", signal, timeout: 0 });
        return data;
    },
    async download(gift) {
        const url = URL.createObjectURL(await courseGiftApi.file(gift.id));
        const link = document.createElement("a");
        link.href = url;
        link.download = gift.details.filename || gift.name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
};

export default courseGiftApi;
