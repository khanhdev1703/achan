import apiClient from "@/lib/apiClient";

const enrollmentApi = {
    async searchStudents(courseId, q, signal) {
        return (await apiClient.get(`/enrollments/course/${courseId}/students/search`, { params: { q }, signal })).data;
    },
    async addStudent(courseId, studentId, durationMonths) {
        return (await apiClient.post(`/enrollments/course/${courseId}/students`, { studentId, durationMonths })).data;
    },
    async getRequestStatus(courseId) {
        return (await apiClient.get(`/enrollments/course/${courseId}/request`)).data;
    },
    async getRequests(courseId) {
        return (await apiClient.get("/enrollments/requests", { params: courseId ? { courseId } : {} })).data;
    },
    async submitRequest(courseId, type, durationMonths) {
        return (await apiClient.post(`/enrollments/course/${courseId}/request`, { type, durationMonths })).data;
    },
    async reviewRequest(request, decision, durationMonths) {
        return (await apiClient.patch(`/enrollments/requests/${request.id}`, { decision, updatedAt: request.updatedAt, durationMonths })).data;
    },
    async cancelRequest(request) {
        return (await apiClient.patch(`/enrollments/requests/${request.id}/cancel`, {
            updatedAt: request.updatedAt,
        })).data;
    },
    async getByCourse(courseId, signal) {
        const response = await apiClient.get(
            `/enrollments/course/${courseId}`,
            { params: { includeProgress: true }, signal },
        );

        return response.data;
    },

    async getStudentProgress(courseId, enrollmentId, signal) {
        const response = await apiClient.get(
            `/enrollments/course/${courseId}/students/${enrollmentId}/progress`,
            { signal },
        );
        return response.data;
    },

    async updateExpiration(enrollmentId, durationMonths) {
        const response = await apiClient.patch(
            `/enrollments/${enrollmentId}/expiration`,
            {
                durationMonths,
            }
        );

        return response.data;
    },

    async remove(enrollmentId) {
        const response = await apiClient.delete(
            `/enrollments/${enrollmentId}`
        );

        return response.data;
    },
};

export default enrollmentApi;
