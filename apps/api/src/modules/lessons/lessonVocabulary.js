import { randomUUID } from "node:crypto";

export const MAX_VOCABULARY_WORDS = 200;

const invalidVocabulary = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
};

export const parseLessonVocabulary = (input) => {
    if (typeof input === "string") {
        try {
            input = JSON.parse(input);
        } catch {
            throw invalidVocabulary("Danh sách từ vựng không hợp lệ.");
        }
    }
    if (!Array.isArray(input) || input.length > MAX_VOCABULARY_WORDS) {
        throw invalidVocabulary(`Danh sách từ vựng phải có tối đa ${MAX_VOCABULARY_WORDS} từ.`);
    }

    const ids = new Set();
    return input.map((word, index) => {
        if (!word || typeof word !== "object" || Array.isArray(word)) {
            throw invalidVocabulary(`Từ số ${index + 1} không hợp lệ.`);
        }
        const field = (name, label, required, maxLength) => {
            const value = word[name] ?? "";
            if (typeof value !== "string" || value.length > maxLength) {
                throw invalidVocabulary(`${label} của từ số ${index + 1} phải là văn bản, tối đa ${maxLength} ký tự.`);
            }
            const text = value.trim();
            if (required && !text) {
                throw invalidVocabulary(`Vui lòng nhập ${label.toLowerCase()} cho từ số ${index + 1}.`);
            }
            return text;
        };
        const id = typeof word.id === "string" && word.id.length <= 100 && word.id.trim()
            ? word.id.trim()
            : randomUUID();
        if (ids.has(id)) throw invalidVocabulary("Các từ không được trùng mã định danh.");
        ids.add(id);
        return {
            id,
            lao: field("lao", "Tiếng Lào", true, 300),
            vietnamese: field("vietnamese", "Nghĩa tiếng Việt", true, 500),
            phonetic: field("phonetic", "Phiên âm", false, 300),
        };
    });
};
