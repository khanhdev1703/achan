export const MAX_VIDEO_CHUNK_SIZE = 8 * 1024 * 1024;
const CHUNK_TIMEOUT = 180_000;
const SAVE_TIMEOUT = 120_000;
const waitBeforeRetry = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
    try {
        const started = await client.post("/lessons/video-uploads", {
            target, name: video.name, type: video.type, size: video.size,
        }, { timeout: 15_000 });
        const session = started.data?.data;
        if (!session?.id || !Number.isSafeInteger(session.chunkSize) || session.chunkSize <= 0
            || session.chunkSize > MAX_VIDEO_CHUNK_SIZE || session.totalChunks !== Math.ceil(video.size / session.chunkSize)) {
            throw new Error("Máy chủ chưa sẵn sàng nhận video. Vui lòng thử lại sau.");
        }
        uploadId = session.id;
        for (let index = 0; index < session.totalChunks; index++) {
            const offset = index * session.chunkSize;
            const chunk = video.slice(offset, Math.min(video.size, offset + session.chunkSize), "application/octet-stream");
            for (let attempt = 0; ; attempt++) {
                try {
                    await client.put(`/lessons/video-uploads/${encodeURIComponent(uploadId)}/chunks/${index}`, chunk, {
                        timeout: CHUNK_TIMEOUT,
                        headers: { "Content-Type": "application/octet-stream" },
                        onUploadProgress: (event) => {
                            const loaded = Math.min(chunk.size, Math.max(0, event.loaded || 0));
                            // 100% is reserved for the last server acknowledgement.
                            reportProgress(Math.min(99, (offset + loaded) * 100 / video.size));
                        },
                    });
                    reportProgress((offset + chunk.size) * 100 / video.size);
                    break;
                } catch (error) {
                    if (attempt >= 2 || !retryable(error)) throw error;
                    await wait(600 * (attempt + 1));
                }
            }
        }

        const payload = new FormData();
        for (const [key, value] of data.entries()) {
            if (key !== "video" && key !== "videoUploadId") payload.append(key, value);
        }
        payload.append("videoUploadId", uploadId);
        stage = "saving";
        const response = await client[method](url, payload, { timeout: SAVE_TIMEOUT });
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
    if (error?.videoUploadStage === "saving" && !error.response) {
        return "Chưa nhận được xác nhận lưu video. Hãy tải lại trang để kiểm tra trước khi thử lại.";
    }
    if (error?.videoUploadStage) {
        return "Tải video bị gián đoạn. Vui lòng kiểm tra kết nối mạng và thử lại.";
    }
    return fallback;
};
