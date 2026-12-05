import { Router } from "express";

import adminController from "./admin.controller.js";
import workspaceRoutes from "./admin.workspace.routes.js";
import { adminBackupRouters } from "../../backup/adminBackup.instance.js";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Downloads use a short-lived cookie and recheck current ADMIN credentials.
router.use("/backups", adminBackupRouters.download, adminBackupRouters.admin);

// Toàn bộ API quản trị dữ liệu gốc chỉ dành cho ADMIN.
router.use(auth, authorize("ADMIN"));
router.use("/workspace", workspaceRoutes);

// Raw collections are for inspection. Mutations must use audited domain actions.
router.use("/tables/:table", (req, res, next) => {
    if (["POST", "PATCH", "DELETE"].includes(req.method)) {
        return res.status(403).json({ success: false, message: "Dữ liệu nâng cao chỉ được xem. Vui lòng dùng chức năng quản trị tương ứng." });
    }
    next();
});

// Danh sách bảng và tổng quan
router.get("/tables", adminController.getTables);
router.get("/overview", adminController.getOverview);

// Lựa chọn cho trường tham chiếu
router.get("/options/:table", adminController.getOptions);

// Dữ liệu gốc của từng bảng
router.get("/tables/:table", adminController.listRows);
router.post("/tables/:table", adminController.createRow);
router.get(
    "/tables/:table/schema",
    adminController.getSchema
);
router.get("/tables/:table/:id", adminController.getRow);
router.patch("/tables/:table/:id", adminController.updateRow);
router.delete("/tables/:table/:id", adminController.deleteRow);

export default router;
