import AppError from "../../utils/appError.js";

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

const ID_FIELD = {
    key: "id",
    label: "ID",
    type: "id",
    readOnly: true,
};

const CREATED_AT_FIELD = {
    key: "createdAt",
    label: "Ngày tạo",
    type: "date",
    readOnly: true,
};

const UPDATED_AT_FIELD = {
    key: "updatedAt",
    label: "Ngày cập nhật",
    type: "date",
    readOnly: true,
};

const ROLE_OPTIONS = [
    { value: "ADMIN", label: "Quản trị viên" },
    { value: "TEACHER", label: "Giáo viên" },
    { value: "STUDENT", label: "Học sinh" },
];

const REQUEST_TYPE_OPTIONS = [
    { value: "ENROLL", label: "Đăng ký" },
    { value: "RENEW", label: "Gia hạn" },
];

const REQUEST_STATUS_OPTIONS = [
    { value: "PENDING", label: "Chờ duyệt" },
    { value: "APPROVED", label: "Đã duyệt" },
    { value: "REJECTED", label: "Từ chối" },
    { value: "CANCELLED", label: "Đã huỷ" },
];

const NOTIFICATION_TYPE_OPTIONS = [
    { value: "ENROLLMENT_REQUEST", label: "Yêu cầu học" },
    { value: "REQUEST_APPROVED", label: "Yêu cầu được duyệt" },
    { value: "REQUEST_REJECTED", label: "Yêu cầu bị từ chối" },
    { value: "COURSE_ENROLLED", label: "Đã vào khóa học" },
    { value: "ENROLLMENT_RENEWED", label: "Gia hạn khóa học" },
    { value: "ENROLLMENT_REMOVED", label: "Bị gỡ khỏi khóa học" },
    { value: "LESSON_ADDED", label: "Bài học mới" },
];

/*
 * Mỗi bảng dữ liệu gốc đều khai báo rõ các trường được phép đọc/sửa.
 * Controller chỉ làm việc với danh sách này, không nhận tên trường tự do.
 */
const ADMIN_TABLES = [
    {
        key: "user",
        model: "user",
        label: "Người dùng",
        description: "Tài khoản học sinh, giáo viên và quản trị viên.",
        group: "Người dùng",
        searchFields: ["name", "email", "studentCode"],
        optionLabel: "name",
        optionDetail: "email",
        listFields: ["name", "email", "role", "studentCode", "isDelete"],
        fields: [
            ID_FIELD,
            {
                key: "name",
                label: "Họ tên",
                type: "text",
            },
            {
                key: "email",
                label: "Email",
                type: "text",
            },
            {
                key: "password",
                label: "Mật khẩu",
                type: "password",
                createOnly: true,
            },
            {
                key: "avatar",
                label: "Ảnh đại diện",
                type: "text",
                nullable: true,
            },
            {
                key: "role",
                label: "Vai trò",
                type: "enum",
                options: ROLE_OPTIONS,
            },
            {
                key: "studentCode",
                label: "Mã học sinh",
                type: "text",
                nullable: true,
            },
            {
                key: "isDelete",
                label: "Đã xoá mềm",
                type: "bool",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "course",
        model: "course",
        label: "Khóa học",
        description: "Khóa học do giáo viên tạo.",
        group: "Khóa học & bài giảng",
        searchFields: ["title"],
        optionLabel: "title",
        listFields: ["title", "teacherId", "price", "durationMonths", "status"],
        fields: [
            ID_FIELD,
            {
                key: "teacherId",
                label: "Giáo viên",
                type: "ref",
                refTable: "user",
            },
            {
                key: "title",
                label: "Tên khóa học",
                type: "text",
            },
            {
                key: "description",
                label: "Mô tả",
                type: "textarea",
                nullable: true,
            },
            {
                key: "thumbnail",
                label: "Ảnh khóa học",
                type: "text",
                nullable: true,
            },
            {
                key: "price",
                label: "Học phí (nghìn đồng)",
                type: "int",
                min: 0,
            },
            {
                key: "listPrice",
                label: "Giá gốc (nghìn đồng)",
                type: "int",
                min: 0,
                nullable: true,
            },
            {
                key: "durationMonths",
                label: "Thời hạn (tháng)",
                type: "int",
                min: 1,
            },
            {
                key: "status",
                label: "Đang mở",
                type: "bool",
            },
            {
                key: "isDelete",
                label: "Đã xoá mềm",
                type: "bool",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "lesson",
        model: "lesson",
        label: "Bài học",
        description: "Bài giảng nằm trong khóa học.",
        group: "Khóa học & bài giảng",
        searchFields: ["title"],
        optionLabel: "title",
        listFields: ["title", "courseId", "order", "isFree", "duration"],
        fields: [
            ID_FIELD,
            {
                key: "courseId",
                label: "Khóa học",
                type: "ref",
                refTable: "course",
            },
            {
                key: "title",
                label: "Tên bài",
                type: "text",
            },
            {
                key: "description",
                label: "Mô tả",
                type: "textarea",
                nullable: true,
            },
            {
                key: "video",
                label: "Video",
                type: "text",
                nullable: true,
            },
            {
                key: "vocabulary",
                label: "Từ vựng (JSON)",
                type: "json",
                nullable: true,
            },
            {
                key: "duration",
                label: "Thời lượng (giây)",
                type: "int",
                nullable: true,
                min: 0,
            },
            {
                key: "order",
                label: "Thứ tự",
                type: "int",
                min: 0,
            },
            {
                key: "isFree",
                label: "Học miễn phí",
                type: "bool",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "lessonDocument",
        model: "lessonDocument",
        label: "Tài liệu bài học",
        description: "Tệp đính kèm của bài học.",
        group: "Khóa học & bài giảng",
        searchFields: ["name"],
        listFields: ["name", "lessonId", "mimeType", "size"],
        fields: [
            ID_FIELD,
            {
                key: "lessonId",
                label: "Bài học",
                type: "ref",
                refTable: "lesson",
            },
            {
                key: "name",
                label: "Tên tài liệu",
                type: "text",
            },
            {
                key: "url",
                label: "Đường dẫn",
                type: "text",
            },
            {
                key: "mimeType",
                label: "Loại tệp",
                type: "text",
            },
            {
                key: "size",
                label: "Kích thước (byte)",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "enrollment",
        model: "enrollment",
        label: "Ghi danh",
        description: "Học sinh đang có quyền truy cập khóa học.",
        group: "Học tập",
        searchFields: [],
        listFields: ["studentId", "courseId", "enrolledAt", "expiresAt"],
        fields: [
            ID_FIELD,
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "courseId",
                label: "Khóa học",
                type: "ref",
                refTable: "course",
            },
            {
                key: "enrolledAt",
                label: "Ngày ghi danh",
                type: "date",
            },
            {
                key: "expiresAt",
                label: "Hết hạn",
                type: "date",
            },
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "enrollmentRequest",
        model: "enrollmentRequest",
        label: "Yêu cầu học",
        description: "Yêu cầu đăng ký hoặc gia hạn khóa học.",
        group: "Học tập",
        searchFields: [],
        listFields: [
            "studentId",
            "courseId",
            "type",
            "status",
            "durationMonths",
        ],
        fields: [
            ID_FIELD,
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "courseId",
                label: "Khóa học",
                type: "ref",
                refTable: "course",
            },
            {
                key: "type",
                label: "Loại yêu cầu",
                type: "enum",
                options: REQUEST_TYPE_OPTIONS,
            },
            {
                key: "status",
                label: "Trạng thái",
                type: "enum",
                options: REQUEST_STATUS_OPTIONS,
            },
            {
                key: "durationMonths",
                label: "Số tháng",
                type: "int",
                min: 1,
            },
            {
                key: "reviewedAt",
                label: "Ngày duyệt",
                type: "date",
                nullable: true,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "lessonProgress",
        model: "lessonProgress",
        label: "Tiến độ bài học",
        description: "Trạng thái học và tiến độ từng bài.",
        group: "Học tập",
        searchFields: [],
        listFields: [
            "studentId",
            "lessonId",
            "completedAt",
            "lastAccessedAt",
        ],
        fields: [
            ID_FIELD,
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "lessonId",
                label: "Bài học",
                type: "ref",
                refTable: "lesson",
            },
            {
                key: "completedAt",
                label: "Hoàn thành lúc",
                type: "date",
                nullable: true,
            },
            {
                key: "lastAccessedAt",
                label: "Truy cập gần nhất",
                type: "date",
            },
            {
                key: "videoPositionSeconds",
                label: "Vị trí video (giây)",
                type: "int",
                min: 0,
            },
            {
                key: "videoDurationSeconds",
                label: "Độ dài video (giây)",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "studyActivity",
        model: "studyActivity",
        label: "Hoạt động học tập",
        description: "Mỗi ngày học của từng học sinh.",
        group: "Học tập",
        searchFields: ["dateKey"],
        listFields: [
            "studentId",
            "dateKey",
            "studySeconds",
            "completedLessons",
            "quizSubmissions",
        ],
        fields: [
            ID_FIELD,
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "dateKey",
                label: "Ngày (YYYY-MM-DD)",
                type: "text",
            },
            {
                key: "studySeconds",
                label: "Thời gian học (giây)",
                type: "int",
                min: 0,
            },
            {
                key: "completedLessons",
                label: "Bài hoàn thành",
                type: "int",
                min: 0,
            },
            {
                key: "quizSubmissions",
                label: "Lượt nộp quiz",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
        ],
    },
    {
        key: "quiz",
        model: "quiz",
        label: "Đề trắc nghiệm",
        description: "Đề ôn tập gắn với một bài học.",
        group: "Trắc nghiệm",
        searchFields: ["title"],
        optionLabel: "title",
        listFields: [
            "title",
            "lessonId",
            "passingScore",
            "isPublished",
            "requiresPassForCompletion",
        ],
        fields: [
            ID_FIELD,
            {
                key: "lessonId",
                label: "Bài học",
                type: "ref",
                refTable: "lesson",
            },
            {
                key: "title",
                label: "Tên đề",
                type: "text",
            },
            {
                key: "description",
                label: "Mô tả",
                type: "textarea",
                nullable: true,
            },
            {
                key: "passingScore",
                label: "Điểm đạt (%)",
                type: "int",
                min: 0,
                max: 100,
            },
            {
                key: "isPublished",
                label: "Mở cho học sinh",
                type: "bool",
            },
            {
                key: "requiresPassForCompletion",
                label: "Bắt buộc đạt đề",
                type: "bool",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "question",
        model: "question",
        label: "Câu hỏi",
        description: "Câu hỏi trong đề trắc nghiệm.",
        group: "Trắc nghiệm",
        searchFields: ["content"],
        optionLabel: "content",
        listFields: ["content", "quizId", "order"],
        fields: [
            ID_FIELD,
            {
                key: "quizId",
                label: "Đề",
                type: "ref",
                refTable: "quiz",
            },
            {
                key: "content",
                label: "Nội dung câu hỏi",
                type: "textarea",
            },
            {
                key: "explanation",
                label: "Giải thích",
                type: "textarea",
                nullable: true,
            },
            {
                key: "order",
                label: "Thứ tự",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "questionOption",
        model: "questionOption",
        label: "Lựa chọn đáp án",
        description: "Các phương án trả lời của câu hỏi.",
        group: "Trắc nghiệm",
        searchFields: ["content"],
        optionLabel: "content",
        listFields: ["content", "questionId", "isCorrect", "order"],
        fields: [
            ID_FIELD,
            {
                key: "questionId",
                label: "Câu hỏi",
                type: "ref",
                refTable: "question",
            },
            {
                key: "content",
                label: "Nội dung",
                type: "textarea",
            },
            {
                key: "isCorrect",
                label: "Đáp án đúng",
                type: "bool",
            },
            {
                key: "order",
                label: "Thứ tự",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "quizAttempt",
        model: "quizAttempt",
        label: "Lượt làm bài",
        description: "Lần nộp bài của học sinh.",
        group: "Trắc nghiệm",
        searchFields: [],
        listFields: ["studentId", "quizId", "score", "submittedAt"],
        fields: [
            ID_FIELD,
            {
                key: "quizId",
                label: "Đề",
                type: "ref",
                refTable: "quiz",
            },
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "startedAt",
                label: "Bắt đầu",
                type: "date",
            },
            {
                key: "submittedAt",
                label: "Nộp bài",
                type: "date",
                nullable: true,
            },
            {
                key: "score",
                label: "Điểm (%)",
                type: "int",
                nullable: true,
                min: 0,
                max: 100,
            },
            {
                key: "correctCount",
                label: "Số câu đúng",
                type: "int",
                min: 0,
            },
            {
                key: "totalQuestions",
                label: "Tổng số câu",
                type: "int",
                min: 0,
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "quizAnswer",
        model: "quizAnswer",
        label: "Đáp án đã nộp",
        description: "Ảnh chụp đáp án tại thời điểm nộp bài.",
        group: "Trắc nghiệm",
        searchFields: ["questionContent"],
        listFields: ["questionContent", "isCorrect", "attemptId"],
        fields: [
            ID_FIELD,
            {
                key: "attemptId",
                label: "Lượt làm bài (ID)",
                type: "text",
            },
            {
                key: "questionId",
                label: "Câu hỏi (ID)",
                type: "text",
            },
            {
                key: "order",
                label: "Thứ tự",
                type: "int",
                min: 0,
            },
            {
                key: "questionContent",
                label: "Nội dung câu hỏi",
                type: "textarea",
            },
            {
                key: "selectedOptionId",
                label: "Đáp án đã chọn (ID)",
                type: "text",
                nullable: true,
            },
            {
                key: "selectedContent",
                label: "Đáp án đã chọn",
                type: "textarea",
                nullable: true,
            },
            {
                key: "correctOptionId",
                label: "Đáp án đúng (ID)",
                type: "text",
            },
            {
                key: "correctContent",
                label: "Đáp án đúng",
                type: "textarea",
            },
            {
                key: "explanation",
                label: "Giải thích",
                type: "textarea",
                nullable: true,
            },
            {
                key: "isCorrect",
                label: "Trả lời đúng",
                type: "bool",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
    {
        key: "certificate",
        model: "certificate",
        label: "Chứng nhận",
        description: "Chứng nhận hoàn thành khóa học đã cấp.",
        group: "Chứng nhận & thông báo",
        searchFields: ["studentName", "courseTitle", "code"],
        listFields: ["studentName", "courseTitle", "code", "issuedAt"],
        fields: [
            ID_FIELD,
            {
                key: "studentId",
                label: "Học sinh",
                type: "ref",
                refTable: "user",
            },
            {
                key: "courseId",
                label: "Khóa học",
                type: "ref",
                refTable: "course",
            },
            {
                key: "studentName",
                label: "Tên học sinh",
                type: "text",
            },
            {
                key: "courseTitle",
                label: "Tên khóa học",
                type: "text",
            },
            {
                key: "teacherName",
                label: "Tên giáo viên",
                type: "text",
                nullable: true,
            },
            {
                key: "completedAt",
                label: "Hoàn thành lúc",
                type: "date",
            },
            {
                key: "issuedAt",
                label: "Ngày cấp",
                type: "date",
            },
            {
                key: "code",
                label: "Mã chứng nhận",
                type: "text",
            },
        ],
    },
    {
        key: "notification",
        model: "notification",
        label: "Thông báo",
        description: "Thông báo trong ứng dụng của người dùng.",
        group: "Chứng nhận & thông báo",
        searchFields: ["title", "body", "dedupeKey"],
        listFields: ["title", "recipientId", "type", "isRead", "createdAt"],
        fields: [
            ID_FIELD,
            {
                key: "recipientId",
                label: "Người nhận",
                type: "ref",
                refTable: "user",
            },
            {
                key: "type",
                label: "Loại thông báo",
                type: "enum",
                options: NOTIFICATION_TYPE_OPTIONS,
            },
            {
                key: "title",
                label: "Tiêu đề",
                type: "text",
            },
            {
                key: "body",
                label: "Nội dung",
                type: "textarea",
            },
            {
                key: "data",
                label: "Dữ liệu điều hướng (JSON)",
                type: "json",
                nullable: true,
            },
            {
                key: "isRead",
                label: "Đã đọc",
                type: "bool",
            },
            {
                key: "readAt",
                label: "Đọc lúc",
                type: "date",
                nullable: true,
            },
            {
                key: "dedupeKey",
                label: "Khoá chống trùng",
                type: "text",
            },
            CREATED_AT_FIELD,
            UPDATED_AT_FIELD,
        ],
    },
];

const TABLE_BY_KEY = new Map(
    ADMIN_TABLES.map((table) => [table.key, table])
);

/*
 * Trường bắt buộc khi tạo document mới.
 * Các trường còn lại đã có giá trị mặc định trong schema Prisma.
 */
const REQUIRED_ON_CREATE = {
    user: ["name", "email", "password"],
    course: ["teacherId", "title"],
    lesson: ["courseId", "title", "order"],
    lessonDocument: ["lessonId", "name", "url", "mimeType", "size"],
    enrollment: ["studentId", "courseId", "expiresAt"],
    enrollmentRequest: [
        "studentId",
        "courseId",
        "type",
        "durationMonths",
    ],
    lessonProgress: ["studentId", "lessonId"],
    studyActivity: ["studentId", "dateKey"],
    quiz: ["lessonId", "title"],
    question: ["quizId", "content", "order"],
    questionOption: ["questionId", "content", "order"],
    quizAttempt: ["quizId", "studentId", "totalQuestions"],
    quizAnswer: [
        "attemptId",
        "questionId",
        "order",
        "questionContent",
        "correctOptionId",
        "correctContent",
        "isCorrect",
    ],
    certificate: [
        "studentId",
        "courseId",
        "studentName",
        "courseTitle",
        "completedAt",
        "code",
    ],
    notification: [
        "recipientId",
        "type",
        "title",
        "body",
        "dedupeKey",
    ],
};

const getTable = (tableKey) => {
    return TABLE_BY_KEY.get(tableKey) || null;
};

const requireTable = (tableKey) => {
    const table = getTable(tableKey);

    if (!table) {
        throw new AppError("Bảng dữ liệu không tồn tại.", 404);
    }

    return table;
};

const isObjectId = (value) => {
    return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
};

const buildSearchWhere = (table, keyword) => {
    const q = typeof keyword === "string" ? keyword.trim() : "";

    if (!q || !table.searchFields.length) {
        return {};
    }

    return {
        OR: table.searchFields.map((field) => ({
            [field]: {
                contains: q,
                mode: "insensitive",
            },
        })),
    };
};

const coerceFieldValue = (field, value) => {
    // Ô trống trên form gửi chuỗi rỗng: trường cho phép null thì lưu null.
    if (
        value === "" &&
        field.nullable &&
        field.type !== "json"
    ) {
        return null;
    }

    if (value === null || value === undefined) {
        if (field.nullable) {
            return null;
        }

        throw new AppError(
            `${field.label} không được để trống.`,
            400
        );
    }

    switch (field.type) {
        case "text":
        case "textarea": {
            if (typeof value !== "string") {
                throw new AppError(
                    `${field.label} không hợp lệ.`,
                    400
                );
            }

            const trimmed = value.trim();

            if (!trimmed) {
                if (field.nullable) {
                    return null;
                }

                throw new AppError(
                    `${field.label} không được để trống.`,
                    400
                );
            }

            return trimmed;
        }

        case "int": {
            const number =
                typeof value === "number"
                    ? value
                    : Number(String(value).trim());

            if (!Number.isInteger(number)) {
                throw new AppError(
                    `${field.label} phải là số nguyên.`,
                    400
                );
            }

            if (field.min !== undefined && number < field.min) {
                throw new AppError(
                    `${field.label} phải lớn hơn hoặc bằng ${field.min}.`,
                    400
                );
            }

            if (field.max !== undefined && number > field.max) {
                throw new AppError(
                    `${field.label} phải nhỏ hơn hoặc bằng ${field.max}.`,
                    400
                );
            }

            return number;
        }

        case "bool": {
            if (typeof value !== "boolean") {
                throw new AppError(
                    `${field.label} không hợp lệ.`,
                    400
                );
            }

            return value;
        }

        case "date": {
            const date =
                value instanceof Date
                    ? value
                    : new Date(value);

            if (Number.isNaN(date.getTime())) {
                throw new AppError(
                    `${field.label} không phải ngày giờ hợp lệ.`,
                    400
                );
            }

            return date;
        }

        case "enum": {
            const allowed = field.options.some(
                (option) => option.value === value
            );

            if (!allowed) {
                throw new AppError(
                    `${field.label} không hợp lệ.`,
                    400
                );
            }

            return value;
        }

        case "password": {
            if (typeof value !== "string" || value.length < 6) {
                throw new AppError(
                    `${field.label} phải có ít nhất 6 ký tự.`,
                    400
                );
            }

            return value;
        }

        case "json": {
            if (typeof value === "string") {
                const trimmed = value.trim();

                if (!trimmed) {
                    if (field.nullable) {
                        return null;
                    }

                    throw new AppError(
                        `${field.label} không được để trống.`,
                        400
                    );
                }

                try {
                    return JSON.parse(trimmed);
                } catch {
                    throw new AppError(
                        `${field.label} không phải JSON hợp lệ.`,
                        400
                    );
                }
            }

            if (typeof value === "object") {
                return value;
            }

            throw new AppError(
                `${field.label} không hợp lệ.`,
                400
            );
        }

        case "ref": {
            if (!isObjectId(value)) {
                throw new AppError(
                    `${field.label} không hợp lệ.`,
                    400
                );
            }

            return value;
        }

        default:
            throw new AppError(
                `${field.label} không hỗ trợ chỉnh sửa.`,
                400
            );
    }
};

const FILTER_OPERATORS = new Set([
    "$eq",
    "$ne",
    "$in",
    "$nin",
    "$gt",
    "$gte",
    "$lt",
    "$lte",
    "$contains",
    "$exists",
]);

const assertWritableKeys = (table, body, mode) => {
    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw new AppError(
            "Document phải là một object JSON.",
            400
        );
    }

    const fields = new Map(
        table.fields.map((field) => [field.key, field])
    );

    Object.keys(body).forEach((key) => {
        const field = fields.get(key);

        if (!field) {
            throw new AppError(
                `Trường không tồn tại: ${key}.`,
                400
            );
        }

        if (field.type === "id" || field.readOnly) {
            throw new AppError(
                `${field.label} là trường chỉ đọc.`,
                400
            );
        }

        if (mode === "update" && field.createOnly) {
            throw new AppError(
                `${field.label} chỉ dùng khi tạo mới.`,
                400
            );
        }
    });
};

const pickCreateData = (table, body) => {
    assertWritableKeys(table, body, "create");

    const requiredFields =
        REQUIRED_ON_CREATE[table.key] || [];

    const data = {};

    table.fields.forEach((field) => {
        if (field.type === "id" || field.readOnly) {
            return;
        }

        const hasValue =
            Object.prototype.hasOwnProperty.call(
                body,
                field.key
            );

        if (!hasValue) {
            if (requiredFields.includes(field.key)) {
                throw new AppError(
                    `${field.label} không được để trống.`,
                    400
                );
            }

            return;
        }

        data[field.key] = coerceFieldValue(
            field,
            body[field.key]
        );
    });

    return data;
};

const coerceFilterScalar = (field, value) => {
    if (value === null) {
        return null;
    }

    if (field.type === "json") {
        throw new AppError(
            `${field.label} chỉ hỗ trợ $exists trong bộ lọc.`,
            400
        );
    }

    if (field.type === "id") {
        if (!isObjectId(value)) {
            throw new AppError(
                `${field.label} không hợp lệ.`,
                400
            );
        }

        return value;
    }

    return coerceFieldValue(field, value);
};

const buildFieldFilter = (field, raw) => {
    const isOperatorObject =
        raw !== null &&
        typeof raw === "object" &&
        !Array.isArray(raw) &&
        !(raw instanceof Date);

    if (!isOperatorObject) {
        return {
            equals: coerceFilterScalar(field, raw),
        };
    }

    const entries = Object.entries(raw);

    if (!entries.length) {
        throw new AppError(
            `Bộ lọc cho ${field.label} đang rỗng.`,
            400
        );
    }

    const filter = {};

    entries.forEach(([operator, value]) => {
        if (!FILTER_OPERATORS.has(operator)) {
            throw new AppError(
                `Toán tử không hỗ trợ: ${operator}.`,
                400
            );
        }

        switch (operator) {
            case "$eq":
                filter.equals = coerceFilterScalar(
                    field,
                    value
                );
                break;

            case "$ne":
                filter.not = coerceFilterScalar(field, value);
                break;

            case "$in":
            case "$nin": {
                if (!Array.isArray(value)) {
                    throw new AppError(
                        `${operator} cần một mảng giá trị.`,
                        400
                    );
                }

                const values = value.map((item) =>
                    coerceFilterScalar(field, item)
                );

                filter[
                    operator === "$in" ? "in" : "notIn"
                ] = values;
                break;
            }

            case "$gt":
            case "$gte":
            case "$lt":
            case "$lte": {
                if (!["int", "date"].includes(field.type)) {
                    throw new AppError(
                        `${operator} chỉ dùng cho số hoặc ngày.`,
                        400
                    );
                }

                filter[operator.slice(1)] =
                    coerceFilterScalar(field, value);
                break;
            }

            case "$contains": {
                if (
                    !["text", "textarea"].includes(
                        field.type
                    ) ||
                    typeof value !== "string"
                ) {
                    throw new AppError(
                        "$contains chỉ dùng cho trường văn bản.",
                        400
                    );
                }

                filter.contains = value;
                break;
            }

            case "$exists": {
                if (typeof value !== "boolean") {
                    throw new AppError(
                        "$exists cần giá trị true hoặc false.",
                        400
                    );
                }

                if (value) {
                    filter.not = null;
                } else {
                    filter.equals = null;
                }

                break;
            }
        }
    });

    return filter;
};

const buildFilterWhere = (table, filter) => {
    if (filter === undefined || filter === null) {
        return {};
    }

    if (typeof filter !== "object" || Array.isArray(filter)) {
        throw new AppError(
            "Bộ lọc phải là một object JSON.",
            400
        );
    }

    const where = {};

    Object.entries(filter).forEach(([key, raw]) => {
        const field = table.fields.find(
            (item) => item.key === key
        );

        if (!field) {
            throw new AppError(
                `Trường lọc không tồn tại: ${key}.`,
                400
            );
        }

        if (field.createOnly || field.type === "password") {
            throw new AppError(
                `Không thể lọc theo ${field.label}.`,
                400
            );
        }

        where[key] = buildFieldFilter(field, raw);
    });

    return where;
};

const parseFilterJson = (raw) => {
    if (raw === undefined || raw === null || raw === "") {
        return {};
    }

    let value = raw;

    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        } catch {
            throw new AppError(
                "Bộ lọc không phải JSON hợp lệ.",
                400
            );
        }
    }

    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) {
        throw new AppError(
            "Bộ lọc phải là một object JSON.",
            400
        );
    }

    return value;
};

const pickUpdateData = (table, body) => {
    const payload =
        body && typeof body === "object" ? body : {};

    assertWritableKeys(table, payload, "update");

    const data = {};

    table.fields.forEach((field) => {
        if (
            field.readOnly ||
            field.type === "id" ||
            field.createOnly
        ) {
            return;
        }

        if (
            !Object.prototype.hasOwnProperty.call(
                payload,
                field.key
            )
        ) {
            return;
        }

        data[field.key] = coerceFieldValue(
            field,
            payload[field.key]
        );
    });

    if (!Object.keys(data).length) {
        throw new AppError(
            "Không có thông tin cần cập nhật.",
            400
        );
    }

    return data;
};

const sanitizeRow = (table, row) => {
    if (!row) {
        return row;
    }

    if (table.key !== "user") {
        return row;
    }

    const { password, ...safeRow } = row;

    return safeRow;
};

const buildOptionLabel = (table, item) => {
    const main = item[table.optionLabel];

    const text =
        main === null || main === undefined
            ? item.id
            : String(main).replace(/\s+/g, " ").trim();

    const label =
        text.length > 80 ? `${text.slice(0, 77)}...` : text;

    if (table.optionDetail && item[table.optionDetail]) {
        return `${label} · ${item[table.optionDetail]}`;
    }

    return label;
};

const detectValueType = (value) => {
    if (value === null || value === undefined) {
        return "null";
    }

    if (Array.isArray(value)) {
        return "array";
    }

    if (value instanceof Date) {
        return "date";
    }

    if (typeof value === "number") {
        return Number.isInteger(value) ? "int" : "number";
    }

    if (typeof value === "string") {
        return "string";
    }

    if (typeof value === "boolean") {
        return "boolean";
    }

    return "object";
};

const countTypes = (types) => {
    return [...types.entries()]
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count);
};

/*
 * Tổng hợp schema từ một mẫu document, giống tab Schema của Compass:
 * mỗi field kèm kiểu dữ liệu quan sát được và tỉ lệ xuất hiện.
 */
const summarizeSchema = (table, documents) => {
    const sampled = documents.length;
    const stats = new Map();

    documents.forEach((document) => {
        Object.entries(document).forEach(([key, value]) => {
            const entry =
                stats.get(key) || { present: 0, types: new Map() };

            const type = detectValueType(value);

            entry.present += 1;
            entry.types.set(
                type,
                (entry.types.get(type) || 0) + 1
            );

            stats.set(key, entry);
        });
    });

    const fields = table.fields
        .filter((field) => !field.createOnly)
        .map((field) => {
            const entry =
                stats.get(field.key) || {
                    present: 0,
                    types: new Map(),
                };

            return {
                key: field.key,
                label: field.label,
                type: field.type,
                required: (
                    REQUIRED_ON_CREATE[table.key] || []
                ).includes(field.key),
                refLabel: field.refTable
                    ? getTable(field.refTable)?.label || null
                    : null,
                present: entry.present,
                percentage: sampled
                    ? Math.round(
                          (entry.present / sampled) * 100
                      )
                    : 0,
                types: countTypes(entry.types),
            };
        });

    const known = new Set(
        table.fields.map((field) => field.key)
    );

    const unknownFields = [...stats.entries()]
        .filter(([key]) => !known.has(key))
        .map(([key, entry]) => ({
            key,
            present: entry.present,
            percentage: sampled
                ? Math.round((entry.present / sampled) * 100)
                : 0,
            types: countTypes(entry.types),
        }));

    return { sampled, fields, unknownFields };
};

export {
    ADMIN_TABLES,
    REQUIRED_ON_CREATE,
    getTable,
    requireTable,
    isObjectId,
    buildSearchWhere,
    buildFilterWhere,
    parseFilterJson,
    coerceFieldValue,
    assertWritableKeys,
    pickCreateData,
    pickUpdateData,
    sanitizeRow,
    buildOptionLabel,
    summarizeSchema,
};
