import adminService from "./admin.service.js";

const adminController = {
    // GET /admin/tables
    getTables(req, res, next) {
        try {
            res.status(200).json({
                success: true,
                message: "Lấy danh sách bảng dữ liệu thành công.",
                data: adminService.getTables(),
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /admin/overview
    async getOverview(req, res, next) {
        try {
            const overview =
                await adminService.getOverview();

            res.status(200).json({
                success: true,
                message: "Lấy tổng quan dữ liệu thành công.",
                data: overview,
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /admin/tables/:table
    async listRows(req, res, next) {
        try {
            const result = await adminService.listRows(
                req.params.table,
                req.query
            );

            res.status(200).json({
                success: true,
                message: "Lấy dữ liệu bảng thành công.",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },

    // POST /admin/tables/:table
    async createRow(req, res, next) {
        try {
            const row = await adminService.createRow(
                req.params.table,
                req.body
            );

            res.status(201).json({
                success: true,
                message: "Tạo document thành công.",
                data: row,
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /admin/tables/:table/schema
    async getSchema(req, res, next) {
        try {
            const schema = await adminService.getSchema(
                req.params.table
            );

            res.status(200).json({
                success: true,
                message: "Lấy schema collection thành công.",
                data: schema,
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /admin/tables/:table/:id
    async getRow(req, res, next) {
        try {
            const row = await adminService.getRow(
                req.params.table,
                req.params.id
            );

            res.status(200).json({
                success: true,
                message: "Lấy bản ghi thành công.",
                data: row,
            });
        } catch (error) {
            next(error);
        }
    },

    // PATCH /admin/tables/:table/:id
    async updateRow(req, res, next) {
        try {
            const row = await adminService.updateRow(
                req.params.table,
                req.params.id,
                req.body,
                req.user.id
            );

            res.status(200).json({
                success: true,
                message: "Cập nhật bản ghi thành công.",
                data: row,
            });
        } catch (error) {
            next(error);
        }
    },

    // DELETE /admin/tables/:table/:id
    async deleteRow(req, res, next) {
        try {
            await adminService.deleteRow(
                req.params.table,
                req.params.id,
                req.user.id
            );

            res.status(200).json({
                success: true,
                message: "Xoá bản ghi thành công.",
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /admin/options/:table
    async getOptions(req, res, next) {
        try {
            const items = await adminService.getOptions(
                req.params.table,
                req.query.q
            );

            res.status(200).json({
                success: true,
                message: "Lấy danh sách lựa chọn thành công.",
                data: items,
            });
        } catch (error) {
            next(error);
        }
    },
};

export default adminController;
