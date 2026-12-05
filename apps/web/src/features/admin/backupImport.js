export const IMPORT_CHUNK_SIZE = 8 * 1024 ** 2;
export const backupFingerprint = (file) => JSON.stringify([file.name, file.size, file.lastModified || 0]);

export async function uploadBackupImport({ client, file, session, maxBytes, onProgress, signal, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
    if (!file || !/\.(?:tar|tar\.gz|tgz|taz)$/i.test(file.name) || file.size <= 0 || file.size > maxBytes) throw new Error("Chọn file sao lưu .tar/.tar.gz không vượt quá giới hạn hiển thị.");
    const fingerprint = backupFingerprint(file);
    const base = "/admin/backups/imports";
    if (session && (session.state !== "uploading" || session.fingerprint !== fingerprint)) throw new Error("Chọn lại đúng file của phiên tải dở, hoặc hủy phiên để chọn file khác.");
    if (!session) session = (await client.post(base, { name: file.name, size: file.size, fingerprint }, { signal })).data.data;
    const total = Math.ceil(file.size / IMPORT_CHUNK_SIZE);
    const received = new Set(session.received || []);
    const sizeOf = (index) => Math.min(IMPORT_CHUNK_SIZE, file.size - index * IMPORT_CHUNK_SIZE);
    let complete = [...received].reduce((sum, index) => sum + (Number.isInteger(index) && index >= 0 && index < total ? sizeOf(index) : 0), 0);
    onProgress?.(Math.floor(complete / file.size * 100));
    for (let index = 0; index < total; index++) {
        if (received.has(index)) continue;
        if (signal?.aborted) throw new Error("Đã dừng tải. Bạn có thể tiếp tục với cùng file.");
        const chunk = file.slice(index * IMPORT_CHUNK_SIZE, Math.min(file.size, (index + 1) * IMPORT_CHUNK_SIZE));
        for (let attempt = 0; ; attempt++) {
            try {
                await client.put(`${base}/${session.id}/chunks/${index}`, chunk, { signal, headers: { "Content-Type": "application/octet-stream" }, timeout: 180_000,
                    onUploadProgress: (event) => onProgress?.(Math.min(99, Math.floor((complete + Math.min(event.loaded, chunk.size)) / file.size * 100))) });
                break;
            } catch (error) {
                if (signal?.aborted || attempt >= 2 || (error.response && ![408, 409, 429, 502, 503, 504].includes(error.response.status))) throw error;
                const seconds = Number(error.response?.headers?.["retry-after"]);
                await wait(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 60_000) : 1000 * (attempt + 1));
            }
        }
        complete += sizeOf(index);
        onProgress?.(Math.floor(complete / file.size * 100));
    }
    // Idempotent endpoint: a lost response is recovered by polling the job.
    await client.post(`${base}/${session.id}/prepare`, null, { signal, timeout: 15_000 });
    return session.id;
}
