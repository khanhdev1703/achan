// src/modules/enrollments/enrollment.routes.js

import { Router } from "express";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";
import enrollmentController from "./enrollment.controller.js";
import enrollmentRequestRoutes from "./enrollmentRequest.routes.js";

import teacherEnrollment from "./teacherEnrollment.service.js";
const router = Router();
const handle = (action) => async (req, res, next) => {
    try { res.json({ success: true, data: await action(req) }); }
    catch (error) { next(error); }
};

router.use(auth);
router.get("/course/:courseId/students/search", authorize("TEACHER"), handle((req) =>
    teacherEnrollment.search({ courseId: req.params.courseId, teacherId: req.user.id, query: req.query.q })));
router.post("/course/:courseId/students", authorize("TEACHER"), handle((req) =>
    teacherEnrollment.add({ courseId: req.params.courseId, teacherId: req.user.id, studentId: req.body.studentId, durationMonths: req.body.durationMonths })));
router.get(
    "/course/:courseId/students/:enrollmentId/progress",
    authorize("TEACHER"),
    enrollmentController.getStudentProgress,
);
router.use(enrollmentRequestRoutes);

// ==========================================
// TEACHER
// ==========================================

// GET /enrollment/course/:courseId
router.get(
    "/course/:courseId",
    authorize("TEACHER"),
    enrollmentController.getEnrollmentsByCourse
);

// PATCH /enrollment/:enrollmentId/expiration
router.patch(
    "/:enrollmentId/expiration",
    authorize("TEACHER"),
    enrollmentController.updateExpiration
);

// DELETE /enrollment/:enrollmentId
router.delete(
    "/:enrollmentId",
    authorize("TEACHER"),
    enrollmentController.removeEnrollment
);

export default router;
