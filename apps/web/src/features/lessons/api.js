import apiClient from "@/lib/apiClient";
import { saveLessonWithVideo } from "./lib/videoUpload.js";

const lessonApi = {
    async uploadAudio(lessonId, file, onProgress) {
        const data = new FormData();
        data.append("audio", file);
        const response = await apiClient.put(`/lessons/${lessonId}/audio`, data, {
            timeout: 0,
            onUploadProgress: (event) => onProgress?.(event.total ? Math.round(event.loaded * 100 / event.total) : 0),
        });
        return response.data;
    },
    async deleteAudio(lessonId) {
        const response = await apiClient.delete(`/lessons/${lessonId}/audio`);
        return response.data;
    },
    async updateVocabulary(lessonId, vocabulary) {
        const response = await apiClient.put(
            `/lessons/${lessonId}/vocabulary`,
            { vocabulary }
        );
        return response.data;
    },
    async uploadSentencePatterns(lessonId, formData) {
        const response = await apiClient.post(
            `/lessons/${lessonId}/sentence-patterns`,
            formData,
            { timeout: 0 }
        );
        return response.data;
    },
    async deleteSentencePattern(lessonId, patternId) {
        const response = await apiClient.delete(
            `/lessons/${lessonId}/sentence-patterns/${patternId}`
        );
        return response.data;
    },
    async reorderSentencePatterns(lessonId, ids) {
        const response = await apiClient.put(
            `/lessons/${lessonId}/sentence-patterns/order`,
            { ids }
        );
        return response.data;
    },
    async getLessonsByCourse(courseId) {
        const response = await apiClient.get(
            `/lessons/course/${courseId}`
        );

        return response.data;
    },

    async getById(lessonId) {
        const response = await apiClient.get(
            `/lessons/${lessonId}`
        );

        return response.data;
    },

    async create(courseId, data, onProgress) {
        return saveLessonWithVideo({
            client: apiClient, method: "post", url: `/lessons/course/${courseId}`,
            target: { type: "course", id: courseId }, data, onProgress,
        });
    },

    async update(lessonId, data, onProgress) {
        return saveLessonWithVideo({
            client: apiClient, method: "put", url: `/lessons/${lessonId}`,
            target: { type: "lesson", id: lessonId }, data, onProgress,
        });
    },

    async delete(lessonId) {
        const response = await apiClient.delete(
            `/lessons/${lessonId}`
        );

        return response.data;
    },

    async move(lessonId, direction) {
        const response = await apiClient.put(
            `/lessons/${lessonId}/move`,
            { direction }
        );

        return response.data;
    },

    async restore(lessonId) {
        const response = await apiClient.patch(
            `/lessons/${lessonId}/restore`
        );

        return response.data;
    },
};

export default lessonApi;
