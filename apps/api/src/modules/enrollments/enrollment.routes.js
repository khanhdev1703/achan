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
