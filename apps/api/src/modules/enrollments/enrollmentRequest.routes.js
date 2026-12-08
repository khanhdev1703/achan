import { Router } from "express";
import authorize from "../../middlewares/authorize.js";
import service from "./enrollmentRequest.service.js";

const router = Router();
// Keep the enrollment status endpoint for access checks in Explore.
router.get("/course/:courseId/request", authorize("STUDENT"), async (req, res, next) => {
    try {
        const { enrollment } = await service.getStatus({ courseId: req.params.courseId, studentId: req.user.id });
        res.json({ success: true, data: { enrollment } });
    } catch (error) { next(error); }
});
router.get("/requests", authorize("STUDENT", "TEACHER"), (req, res) => {
    res.json({ success: true, data: [] });
});
const retired = (req, res) => res.status(410).json({
    success: false,
    message: "Yêu cầu đăng ký học đã được bỏ. Vui lòng liên hệ giáo viên để được thêm vào khóa học.",
});
router.post("/course/:courseId/request", authorize("STUDENT"), retired);
router.patch("/requests/:requestId/cancel", authorize("STUDENT"), retired);
router.patch("/requests/:requestId", authorize("TEACHER"), retired);
export default router;
