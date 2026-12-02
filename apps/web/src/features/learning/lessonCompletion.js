const COMPLETION_FIELDS = [
    "isCompleted",
    "completedAt",
    "videoPositionSeconds",
    "videoDurationSeconds",
];

export const mergeLessonCompletion = (lesson, completion) => {
    if (!lesson || !completion) {
        return lesson;
    }

    const next = {
        ...lesson,
        isCompleted: Boolean(completion.isCompleted),
        completedAt:
            completion.completedAt ?? lesson.completedAt ?? null,
        videoPositionSeconds:
            completion.videoPositionSeconds ??
            lesson.videoPositionSeconds ??
            0,
        videoDurationSeconds:
            completion.videoDurationSeconds ??
            lesson.videoDurationSeconds ??
            0,
    };

    // Giữ nguyên object khi không có gì thay đổi: effect đếm thời gian đọc bài
    // phụ thuộc vào object bài học và sẽ khởi động lại nếu object đổi.
    return COMPLETION_FIELDS.every(
        (key) => lesson[key] === next[key]
    )
        ? lesson
        : next;
};
