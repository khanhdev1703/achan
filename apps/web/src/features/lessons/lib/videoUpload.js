export const MAX_VIDEO_CHUNK_SIZE = 8 * 1024 * 1024;
export const MAX_VIDEO_SIZE = 1024 * 1024 * 1024;
const CHUNK_TIMEOUT = 180_000;
const SAVE_TIMEOUT = 120_000;
const waitBeforeRetry = async (ms) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(60_000, until - Date.now())));
    }
};

export const getVideoUploadRetryDelay = (error, attempt, now = Date.now()) => {
    const headers = error?.response?.headers;
    const value = headers?.get?.("retry-after") ?? headers?.["retry-after"] ?? headers?.["Retry-After"];
    if (typeof value === "string" || typeof value === "number") {
        const seconds = Number(value);
        if (String(value).trim() && Number.isFinite(seconds)) {
            if (seconds >= 0) return Math.ceil(seconds * 1000);
        } else {
            const date = Date.parse(value);
            if (Number.isFinite(date)) return Math.max(0, date - now);
        }
    }
    return error?.response?.status === 429 ? 60_000 : 600 * (attempt + 1);
};

const retryable = (error) => !error.response || [408, 409, 429, 502, 503, 504].includes(error.response.status);

export const saveLessonWithVideo = async ({ client, method, url, target, data, onProgress, wait = waitBeforeRetry }) => {
    const video = data?.get?.("video");
    if (!video) {
        const response = await client[method](url, data, { timeout: 30_000 });
        return response.data;
    }

    let uploadId;
    let stage = "uploading";
    let lastProgress = 0;
    const reportProgress = (value) => {
        lastProgress = Math.max(lastProgress, Math.min(100, Math.floor(value)));
        onProgress?.(lastProgress);
    };
    const requestWithRetry = async (action, allowNetworkRetry = false) => {
        for (let attempt = 0; ; attempt++) {
            try {
                return await action();
            } catch (error) {
                const canRetry = error.response?.status === 429 || (allowNetworkRetry && retryable(error));
                if (attempt >= 2 || !canRetry) throw error;
                await wait(getVideoUploadRetryDelay(error, attempt));
            }
        }
    };
    try {
        const started = await requestWithRetry(() => client.post("/lessons/video-uploads", {
            target, name: video.name, type: video.type, size: video.size,
        }, { timeout: 15_000 }));
        const session = started.data?.data;
        if (!session?.id || !Number.isSafeInteger(session.chunkSize) || session.chunkSize <= 0
            || session.chunkSize > MAX_VIDEO_CHUNK_SIZE || session.totalChunks !== Math.ceil(video.size / session.chunkSize)) {
            throw new Error("Máy chủ chưa sẵn sàng nhận video. Vui lòng thử lại sau.");
        }
        uploadId = session.id;
        for (let index = 0; index < session.totalChunks; index++) {
            const offset = index * session.chunkSize;
            const chunk = video.slice(offset, Math.min(video.size, offset + session.chunkSize), "application/octet-stream");
            await requestWithRetry(() => client.put(`/lessons/video-uploads/${encodeURIComponent(uploadId)}/chunks/${index}`, chunk, {
                timeout: CHUNK_TIMEOUT,
                headers: { "Content-Type": "application/octet-stream" },
                onUploadProgress: (event) => {
                    const loaded = Math.min(chunk.size, Math.max(0, event.loaded || 0));
                    // 100% is reserved for the last server acknowledgement.
                    reportProgress(Math.min(99, (offset + loaded) * 100 / video.size));
                },
            }), true);
            reportProgress((offset + chunk.size) * 100 / video.size);
        }

        const payload = { target };
        for (const key of ["title", "description", "isFree"]) {
            if (data.has(key)) payload[key] = data.get(key);
        }
        stage = "saving";
        // A 429 rejects before saving and is safe to retry. A lost response may
        // follow a successful save, so never retry completion on network errors.
        const response = await requestWithRetry(() => client.post(
            `/lessons/video-uploads/${encodeURIComponent(uploadId)}/complete`, payload, { timeout: SAVE_TIMEOUT },
        ));
        return response.data;
    } catch (error) {
        error.videoUploadStage = stage;
        if (uploadId) {
            // Best effort: old parts also expire through the API's temp-file sweeper.
            await client.delete(`/lessons/video-uploads/${encodeURIComponent(uploadId)}`, { timeout: 5_000 }).catch(() => {});
        }
        throw error;
    }
};

export const getVideoUploadErrorMessage = (error, fallback) => {
    if (error?.response?.status === 413) {
        return "Máy chủ từ chối dung lượng tải lên. Vui lòng kiểm tra cấu hình upload video.";
    }
    if (typeof error?.response?.data?.message === "string") return error.response.data.message;
    if (error?.response?.status === 429) return "Upload đang đạt giới hạn tạm thời. Vui lòng thử lại sau.";
    if (error?.videoUploadStage === "saving" && !error.response) {
        return "Chưa nhận được xác nhận lưu video. Hãy tải lại trang để kiểm tra trước khi thử lại.";
    }
    if (error?.videoUploadStage) {
        return "Tải video bị gián đoạn. Vui lòng kiểm tra kết nối mạng và thử lại.";
    }
    return fallback;
};
