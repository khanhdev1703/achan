import adminRepository from "./admin.repository.js";

import AppError from "../../utils/appError.js";
import { hashPassword } from "../../utils/password.js";

import {
    ADMIN_TABLES,
    REQUIRED_ON_CREATE,
    getTable,
    requireTable,
    isObjectId,
    buildSearchWhere,
    buildFilterWhere,
    parseFilterJson,
    pickCreateData,
    pickUpdateData,
    sanitizeRow,
    buildOptionLabel,
    summarizeSchema,
} from "./admin.tables.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const OPTION_LIMIT = 500;
const SCHEMA_SAMPLE_LIMIT = 1000;

const parsePositiveInt = (value, fallback) => {
    const parsed = Number.parseInt(value, 10);

    if (!Number.isFinite(parsed) || parsed < 1) {
        return fallback;
    }

    return parsed;
};

const publicTable = (table) => ({
    key: table.key,
    label: table.label,
    description: table.description,
    group: table.group,
    searchFields: table.searchFields,
    listFields: table.listFields,
    fields: table.fields.map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type,
        readOnly: Boolean(field.readOnly),
        nullable: Boolean(field.nullable),
        createOnly: Boolean(field.createOnly),
        required: (
            REQUIRED_ON_CREATE[table.key] || []
        ).includes(field.key),
        min: field.min,
        max: field.max,
        options: field.options || null,
        refTable: field.refTable || null,
        refLabel: field.refTable
            ? getTable(field.refTable)?.label || null
            : null,
    })),
});

const translateUniqueError = (error) => {
    if (error?.code === "P2002") {
        throw new AppError(
            "Giá trị này đã tồn tại ở bản ghi khác.",
            400
        );
    }

    throw error;
};

const resolveSort = (table, requestedSort, requestedOrder) => {
    const fieldKeys = table.fields
        .filter(
            (field) =>
                field.type !== "json" &&
                !field.createOnly
        )
        .map((field) => field.key);

    const fallback = ["createdAt", "issuedAt", "id"].find(
        (key) => fieldKeys.includes(key)
    );

    const sortField =
        typeof requestedSort === "string" &&
        fieldKeys.includes(requestedSort)
            ? requestedSort
            : fallback;

    return {
        [sortField]:
            requestedOrder === "asc" ? "asc" : "desc",
    };
};

/*
 * Gắn nhãn dễ đọc cho các trường tham chiếu (teacherId, courseId...).
 * Dữ liệu lưu vẫn là ObjectId gốc, nhãn chỉ nằm ở `_refs`.
 */
const attachRefs = async (table, rows) => {
    const refFields = table.fields.filter(
        (field) => field.type === "ref"
    );

    if (!refFields.length || !rows.length) {
        return rows;
    }

    const maps = {};

    await Promise.all(
        refFields.map(async (field) => {
            const refTable = getTable(field.refTable);

            const ids = [
                ...new Set(
                    rows
                        .map((row) => row[field.key])
                        .filter(Boolean)
                ),
            ];

            if (!refTable || !ids.length) {
                maps[field.key] = new Map();
                return;
            }

            const select = {
                id: true,
                [refTable.optionLabel]: true,
            };

            if (refTable.optionDetail) {
                select[refTable.optionDetail] = true;
            }

            const items = await adminRepository.findRefLabels(
                refTable,
                { ids, select }
            );

            maps[field.key] = new Map(
                items.map((item) => [
                    item.id,
                    buildOptionLabel(refTable, item),
                ])
            );
        })
    );

    return rows.map((row) => ({
        ...row,
        _refs: Object.fromEntries(
            refFields.map((field) => [
                field.key,
                maps[field.key].get(row[field.key]) || null,
            ])
        ),
    }));
};

const adminService = {
    getTables() {
        return ADMIN_TABLES.map(publicTable);
    },

    async getOverview() {
        const tables = await Promise.all(
            ADMIN_TABLES.map(async (table) => ({
                key: table.key,
                label: table.label,
                description: table.description,
                group: table.group,
                count: await adminRepository.count(table, {}),
            }))
        );

        return {
            total: tables.reduce(
                (sum, table) => sum + table.count,
                0
            ),
            tables,
        };
    },

    async listRows(tableKey, query = {}) {
        const table = requireTable(tableKey);

        const page = parsePositiveInt(query.page, 1);

        const limit = Math.min(
            MAX_PAGE_SIZE,
            parsePositiveInt(query.limit, DEFAULT_PAGE_SIZE)
        );

        const keyword =
            typeof query.q === "string"
                ? query.q.trim().slice(0, 100)
                : "";

        const filter = parseFilterJson(query.filter);

        const whereParts = [
            buildSearchWhere(table, keyword),
            buildFilterWhere(table, filter),
        ].filter((part) => Object.keys(part).length);

        const where = whereParts.length
            ? { AND: whereParts }
            : {};

        const orderBy = resolveSort(
            table,
            query.sort,
            query.order
        );

        const [total, rows] = await Promise.all([
            adminRepository.count(table, where),
            adminRepository.findMany(table, {
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
            }),
        ]);

        const items = await attachRefs(
            table,
            rows.map((row) => sanitizeRow(table, row))
        );

        return {
            table: publicTable(table),
            items,
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        };
    },

    async getRow(tableKey, id) {
        const table = requireTable(tableKey);

        if (!isObjectId(id)) {
            throw new AppError("ID không hợp lệ.", 400);
        }

        const row = await adminRepository.findById(table, id);

        if (!row) {
            throw new AppError(
                "Không tìm thấy bản ghi.",
                404
            );
        }

        const [item] = await attachRefs(table, [
            sanitizeRow(table, row),
        ]);

        return item;
    },

    async getSchema(tableKey) {
        const table = requireTable(tableKey);

        const [total, rows] = await Promise.all([
            adminRepository.count(table, {}),
            adminRepository.findMany(table, {
                where: {},
                orderBy: resolveSort(table),
                skip: 0,
                take: SCHEMA_SAMPLE_LIMIT,
            }),
        ]);

        const documents = rows.map((row) =>
            sanitizeRow(table, row)
        );

        return {
            table: publicTable(table),
            total,
            ...summarizeSchema(table, documents),
        };
    },

    async createRow(tableKey, body) {
        const table = requireTable(tableKey);

        const data = pickCreateData(table, body);

        if (table.key === "user") {
            data.email = data.email.toLowerCase();
            data.password = await hashPassword(
                data.password
            );
        }

        const created = await adminRepository
            .create(table, data)
            .catch(translateUniqueError);

        const [item] = await attachRefs(table, [
            sanitizeRow(table, created),
        ]);

        return item;
    },

    async updateRow(tableKey, id, body, currentUserId) {
        const table = requireTable(tableKey);

        if (!isObjectId(id)) {
            throw new AppError("ID không hợp lệ.", 400);
        }

        const existing = await adminRepository.findById(
            table,
            id
        );

        if (!existing) {
            throw new AppError(
                "Không tìm thấy bản ghi.",
                404
            );
        }

        const data = pickUpdateData(table, body);

        if (
            table.key === "user" &&
            typeof data.email === "string"
        ) {
            data.email = data.email.toLowerCase();
        }

        if (table.key === "user" && id === currentUserId) {
            if (data.role && data.role !== "ADMIN") {
                throw new AppError(
                    "Không thể tự hạ quyền quản trị của chính mình.",
                    400
                );
            }

            if (data.isDelete === true) {
                throw new AppError(
                    "Không thể tự xoá tài khoản đang đăng nhập.",
                    400
                );
            }
        }

        const updated = await adminRepository
            .update(table, id, data)
            .catch(translateUniqueError);

        const [item] = await attachRefs(table, [
            sanitizeRow(table, updated),
        ]);

        return item;
    },

    async deleteRow(tableKey, id, currentUserId) {
        const table = requireTable(tableKey);

        if (!isObjectId(id)) {
            throw new AppError("ID không hợp lệ.", 400);
        }

        if (table.key === "user" && id === currentUserId) {
            throw new AppError(
                "Không thể xoá tài khoản đang đăng nhập.",
                400
            );
        }

        const existing = await adminRepository.findById(
            table,
            id
        );

        if (!existing) {
            throw new AppError(
                "Không tìm thấy bản ghi.",
                404
            );
        }

        await adminRepository.remove(table, id);
    },

    async getOptions(tableKey, keyword) {
        const table = requireTable(tableKey);

        if (!table.optionLabel) {
            throw new AppError(
                "Bảng này không dùng làm tham chiếu.",
                400
            );
        }

        const q =
            typeof keyword === "string"
                ? keyword.trim().slice(0, 80)
                : "";

        const where = q
            ? {
                  [table.optionLabel]: {
                      contains: q,
                      mode: "insensitive",
                  },
              }
            : {};

        const select = {
            id: true,
            [table.optionLabel]: true,
        };

        if (table.optionDetail) {
            select[table.optionDetail] = true;
        }

        const items = await adminRepository.findOptions(
            table,
            {
                where,
                select,
                orderBy: {
                    [table.optionLabel]: "asc",
                },
                take: OPTION_LIMIT,
            }
        );

        return items.map((item) => ({
            id: item.id,
            label: buildOptionLabel(table, item),
            detail: table.optionDetail
                ? item[table.optionDetail]
                : null,
        }));
    },
};

export default adminService;
