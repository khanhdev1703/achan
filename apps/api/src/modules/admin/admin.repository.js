import { prisma } from "../../config/database.js";

const modelOf = (table) => prisma[table.model];

const adminRepository = {
    create(table, data) {
        return modelOf(table).create({
            data,
        });
    },

    findMany(table, { where, orderBy, skip, take }) {
        return modelOf(table).findMany({
            where,
            orderBy,
            skip,
            take,
        });
    },

    count(table, where) {
        return modelOf(table).count({
            where,
        });
    },

    findById(table, id) {
        return modelOf(table).findUnique({
            where: { id },
        });
    },

    update(table, id, data) {
        return modelOf(table).update({
            where: { id },
            data,
        });
    },

    remove(table, id) {
        return modelOf(table).delete({
            where: { id },
        });
    },

    findOptions(table, { where, select, orderBy, take }) {
        return modelOf(table).findMany({
            where,
            select,
            orderBy,
            take,
        });
    },

    findRefLabels(table, { ids, select }) {
        return modelOf(table).findMany({
            where: {
                id: { in: ids },
            },
            select,
        });
    },
};

export default adminRepository;
