import apiClient from "@/lib/apiClient.js";
import { uploadBackupImport } from "./backupImport.js";

const unwrap = (response) => response.data.data;

const adminApi = {
    importStatus(config = {}) { return apiClient.get("/admin/backups/imports", config).then(unwrap); },
    uploadImport(options) { return uploadBackupImport({ ...options, client: apiClient }); },
    prepareImport(id) { return apiClient.post(`/admin/backups/imports/${id}/prepare`).then(unwrap); },
    confirmImport(id, previewToken) { return apiClient.post(`/admin/backups/imports/${id}/confirm`, { confirm: true, previewToken }).then(unwrap); },
    cancelImport(id) { return apiClient.delete(`/admin/backups/imports/${id}`).then(unwrap); },
    backups(config = {}) {
        return apiClient.get("/admin/backups", config).then(unwrap);
    },
    createBackup() {
        return apiClient.post("/admin/backups").then(unwrap);
    },
    deleteBackup(id) {
        return apiClient.delete(`/admin/backups/${id}`).then(unwrap);
    },
    async downloadBackup(id) {
        const { filename } = await apiClient.post(`/admin/backups/${id}/download-ticket`).then(unwrap);
        const link = document.createElement("a");
        link.href = `${apiClient.defaults.baseURL}/admin/backups/${id}/download`;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
    },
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
