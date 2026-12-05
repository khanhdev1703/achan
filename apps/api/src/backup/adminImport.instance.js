import path from "node:path";
import env from "../config/env.js";
import auth from "../middlewares/auth.js";
import authorize from "../middlewares/authorize.js";
import { importAuthLimiter, importLimiter } from "../middlewares/rateLimiter.js";
import { backupWriteGate } from "./writeGate.js";
import { getActor } from "./adminBackup.instance.js";
import { createAdminImportService } from "./adminImport.js";
import { createImportRouter } from "./adminImport.routes.js";
import { disconnectNotificationClients } from "../modules/notifications/notification.events.js";

export const adminImportService = createAdminImportService({ apiRoot: path.resolve(), uri: env.DATABASE_URL, gate: backupWriteGate, beforeSwitch: disconnectNotificationClients });
export const adminImportRouter = createImportRouter({ service: adminImportService, auth, authorize, getActor, authLimiter: importAuthLimiter, limiter: importLimiter });
