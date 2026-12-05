import { Router } from "express";
import authorize from "../../middlewares/authorize.js";
import service from "./enrollmentRequest.service.js";

const router = Router();
const handle = (action) => async (req, res, next) => {
    try {
        res.json({ success: true, data: await action(req) });
    } catch (error) {
        next(error);
    }
};

router.get(
    "/requests",
    authorize("STUDENT", "TEACHER"),
    handle((req) =>
        service.list({ userId: req.user.id, role: req.user.role, courseId: req.query.courseId }),
    ),
);
router.get(
    "/course/:courseId/request",
    authorize("STUDENT"),
    handle((req) => service.getStatus({ courseId: req.params.courseId, studentId: req.user.id })),
);
router.post(
    "/course/:courseId/request",
    authorize("STUDENT"),
    handle((req) =>
        service.submit({
            courseId: req.params.courseId,
            studentId: req.user.id,
            type: req.body.type,
        }),
    ),
);
router.patch(
    "/requests/:requestId/cancel",
    authorize("STUDENT"),
    handle((req) =>
        service.cancel({
            requestId: req.params.requestId,
            studentId: req.user.id,
            updatedAt: req.body.updatedAt,
        }),
    ),
);
router.patch(
    "/requests/:requestId",
    authorize("TEACHER"),
    handle((req) =>
        service.review({
            requestId: req.params.requestId,
            teacherId: req.user.id,
            decision: req.body.decision,
            updatedAt: req.body.updatedAt,
            durationMonths: req.body.durationMonths,
        }),
    ),
);

export default router;
