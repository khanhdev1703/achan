import apiClient from "@/lib/apiClient.js";

const unwrap = (response) => response.data.data;

const adminApi = {
    resetPassword(id, payload) {
        return apiClient
            .post(`/admin/workspace/users/${id}/password`, payload)
            .then(unwrap);
    },
    revokeSession(id) {
        return apiClient
            .post(`/admin/workspace/sessions/${id}/revoke`)
            .then(unwrap);
    },
    read(path, config = {}) {
        return apiClient.get(`/admin/${path}`, config).then(unwrap);
    },
    workspace(path, config = {}) {
        return apiClient.get(`/admin/workspace/${path}`, config).then(unwrap);
    },
    saveUser(id, payload) {
        return (
            id
                ? apiClient.patch(`/admin/workspace/users/${id}`, payload)
                : apiClient.post("/admin/workspace/users", payload)
        ).then(unwrap);
    },
    saveCourse(id, payload) {
        return (
            id
                ? apiClient.patch(`/admin/workspace/courses/${id}`, payload)
                : apiClient.post("/admin/workspace/courses", payload)
        ).then(unwrap);
    },
};

export default adminApi;
