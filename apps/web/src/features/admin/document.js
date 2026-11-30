export const prettyJson = (value) => {
    return JSON.stringify(value, null, 2);
};

export const parseJsonObject = (text) => {
    if (typeof text !== "string" || !text.trim()) {
        return {
            ok: false,
            error: "JSON không được để trống.",
        };
    }

    let value;

    try {
        value = JSON.parse(text);
    } catch {
        return {
            ok: false,
            error: "JSON không hợp lệ. Kiểm tra dấu phẩy và dấu ngoặc.",
        };
    }

    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) {
        return {
            ok: false,
            error: "Document phải là một object JSON.",
        };
    }

    return { ok: true, value };
};

/**
 * Document không chứa _id, trường hệ thống và trường chỉ dùng khi tạo.
 */
export const documentFields = (table) => {
    return table.fields.filter(
        (field) =>
            !field.readOnly &&
            field.type !== "id" &&
            !field.createOnly
    );
};

export const requiredCreateFields = (table) => {
    return table.fields.filter(
        (field) =>
            field.required &&
            !field.readOnly &&
            field.type !== "id" &&
            !field.createOnly
    );
};

export const pickEditableDocument = (table, row) => {
    const document = {};

    documentFields(table).forEach((field) => {
        if (row && row[field.key] !== undefined) {
            document[field.key] = row[field.key];
        }
    });

    return document;
};

const defaultValueForField = (field) => {
    switch (field.type) {
        case "bool":
            return false;

        case "int":
            return field.min ?? 0;

        case "enum":
            return field.options?.[0]?.value ?? "";

        case "date":
            return new Date().toISOString();

        case "json":
            return null;

        default:
            return "";
    }
};

/**
 * Template cho document mới: chỉ gồm các trường bắt buộc
 * (các trường còn lại đã có giá trị mặc định trong schema).
 */
export const buildCreateTemplate = (table) => {
    const document = {};

    requiredCreateFields(table).forEach((field) => {
        document[field.key] = defaultValueForField(field);
    });

    return document;
};

export const formatDateTimeVN = (value) => {
    if (!value) {
        return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(date);
};
