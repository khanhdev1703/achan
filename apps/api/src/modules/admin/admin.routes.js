import { Router } from "express";

import adminController from "./admin.controller.js";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Toàn bộ API quản trị dữ liệu gốc chỉ dành cho ADMIN.
router.use(auth, authorize("ADMIN"));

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
