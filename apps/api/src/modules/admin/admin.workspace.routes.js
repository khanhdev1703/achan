import { Router } from "express";
import { prisma } from "../../config/database.js";
import { createAdminWorkspace } from "./admin.workspace.js";
import { passwordLimiter } from "../../middlewares/rateLimiter.js";

const workspace = createAdminWorkspace(prisma);
const router = Router();
const handle =
    (action, status = 200) =>
    async (req, res, next) => {
        try {
            res.status(status).json({ success: true, data: await action(req) });
        } catch (error) {
            next(error);
        }
    };

// Mounted after auth + ADMIN authorization in admin.routes.js.
router.get(
    "/summary",
    handle(() => workspace.summary()),
);
router.get(
    "/teachers",
    handle((req) => workspace.teachers(req.query)),
);
router.get(
    "/users",
    handle((req) => workspace.users(req.query)),
);
router.post(
    "/users",
    handle((req) => workspace.saveUser(null, req.body, req.user.id), 201),
);
router.post(
    "/users/:id/password",
    passwordLimiter,
    handle((req) =>
        workspace.resetPassword(req.params.id, req.body, req.user.id),
    ),
);
router.get(
    "/users/:id",
    handle((req) => workspace.user(req.params.id)),
);
router.get(
    "/sessions",
    handle((req) => workspace.sessions(req.query)),
);
router.post(
    "/sessions/:id/revoke",
    handle((req) => workspace.revokeSession(req.params.id, req.user.id)),
);
router.patch(
    "/users/:id",
    handle((req) => workspace.saveUser(req.params.id, req.body, req.user.id)),
);
router.get(
    "/courses",
    handle((req) => workspace.courses(req.query)),
);
router.post(
    "/courses",
    handle((req) => workspace.saveCourse(null, req.body, req.user.id), 201),
);
router.get(
    "/courses/:id",
    handle((req) => workspace.course(req.params.id)),
);
router.patch(
    "/courses/:id",
    handle((req) => workspace.saveCourse(req.params.id, req.body, req.user.id)),
);
router.get(
    "/courses/:id/:section",
    handle((req) =>
        workspace.courseRows(req.params.id, req.params.section, req.query),
    ),
);
router.get(
    "/logs",
    handle((req) => workspace.logs(req.query)),
);

export default router;
