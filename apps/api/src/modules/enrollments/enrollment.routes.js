// src/modules/enrollments/enrollment.routes.js

import { Router } from "express";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";
import enrollmentController from "./enrollment.controller.js";
import enrollmentRequestRoutes from "./enrollmentRequest.routes.js";

const router = Router();

router.use(auth);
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

// GET /enrollment/course/:courseId/check?studentCode=STU001
router.get(
    "/course/:courseId/check",
    authorize("TEACHER"),
    enrollmentController.checkEnrollment
);

// POST /enrollment/course/:courseId
router.post(
    "/course/:courseId",
    authorize("TEACHER"),
    enrollmentController.enrollStudent
);

// PATCH /enrollment/:enrollmentId/expiration
router.patch(
    "/:enrollmentId/expiration",
    authorize("TEACHER"),
    enrollmentController.updateExpiration
);

// GET /enrollment/:enrollmentId
router.get(
    "/:enrollmentId",
    authorize("TEACHER"),
    enrollmentController.getEnrollmentById
);

// DELETE /enrollment/:enrollmentId
router.delete(
    "/:enrollmentId",
    authorize("TEACHER"),
    enrollmentController.removeEnrollment
);

export default router;
