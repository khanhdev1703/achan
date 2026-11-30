import apiClient from "@/lib/apiClient.js";

const unwrap = (response) => response.data.data;

const adminApi = {
    getTables() {
        return apiClient
            .get("/admin/tables")
            .then(unwrap);
    },

    getOverview() {
        return apiClient
            .get("/admin/overview")
            .then(unwrap);
    },

    getRows(table, params = {}) {
        return apiClient
            .get(`/admin/tables/${table}`, { params })
            .then(unwrap);
    },

    getSchema(table) {
        return apiClient
            .get(`/admin/tables/${table}/schema`)
            .then(unwrap);
    },

    getOptions(table, keyword) {
        return apiClient
            .get(`/admin/options/${table}`, {
                params: keyword ? { q: keyword } : undefined,
            })
            .then(unwrap);
    },

    createRow(table, payload) {
        return apiClient
            .post(`/admin/tables/${table}`, payload)
            .then(unwrap);
    },

    updateRow(table, id, payload) {
        return apiClient
            .patch(`/admin/tables/${table}/${id}`, payload)
            .then(unwrap);
    },

    deleteRow(table, id) {
        return apiClient
            .delete(`/admin/tables/${table}/${id}`)
            .then(unwrap);
    },
};

export default adminApi;
