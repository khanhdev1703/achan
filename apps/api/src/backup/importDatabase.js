import { MongoClient, ObjectId } from "mongodb";
import { Prisma } from "@prisma/client";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { databaseName, runMongoTool } from "./backup.js";
import AppError from "../utils/appError.js";

export const IMPORT_MODELS = Prisma.dmmf.datamodel.models;
const allowed = new Set(IMPORT_MODELS.map((model) => model.dbName || model.name));
const PREFIX = /^__achan_(?:stage|before)_[a-f0-9]{24}_/;
const batches = async (cursor, consume) => {
    let batch = [];
    for await (const document of cursor) {
        batch.push(document);
        if (batch.length === 250) { await consume(batch); batch = []; }
    }
    if (batch.length) await consume(batch);
};

export async function openImportDatabase(uri, id, { runTool = runMongoTool } = {}) {
    const name = databaseName(uri);
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15_000 });
    try { await client.connect(); } catch (error) { await client.close(); throw error; }
    const db = client.db(name);
    const stage = `__achan_stage_${id}_`;
    const before = `__achan_before_${id}_`;
    const list = async () => (await db.listCollections({}, { nameOnly: true }).toArray());
    const stageNames = async () => (await list()).filter((entry) => entry.name.startsWith(stage)).map((entry) => entry.name.slice(stage.length));
    const rename = async (source, target) => db.admin().command({ renameCollection: `${name}.${source}`, to: `${name}.${target}`, dropTarget: false });
    const dropPrefix = async (prefix) => {
        for (const entry of await list()) if (entry.name.startsWith(prefix)) await db.collection(entry.name).drop();
    };
    const ensureStage = async (collection) => {
        if (!(await list()).some((entry) => entry.name === stage + collection)) {
            await db.createCollection(stage + collection);
            const live = (await list()).some((entry) => entry.name === collection);
            if (live) {
                const indexes = (await db.collection(collection).listIndexes().toArray()).filter((index) => index.name !== "_id_").map((index) => {
                    const result = {};
                    for (const key of ["key", "name", "unique", "sparse", "expireAfterSeconds", "partialFilterExpression", "collation", "hidden"]) if (index[key] !== undefined) result[key] = index[key];
                    return result;
                });
                if (indexes.length) await db.collection(stage + collection).createIndexes(indexes);
            }
        }
    };
    return {
        stage, before, database: name,
        close: () => client.close(),
        async restore(bundle, manifest, signal) {
            if (manifest.collections.some((entry) => !allowed.has(entry.name))) throw new AppError("Bản sao lưu có collection ngoài schema ứng dụng.", 400);
            await runTool("mongorestore", ["--gzip", "--stopOnError", `--archive=${path.join(bundle, "database.archive.gz")}`,
                `--nsInclude=${manifest.database}.*`, `--nsFrom=${manifest.database}.*`, `--nsTo=${name}.${stage}*`], uri, { signal });
            const actual = await stageNames();
            if (actual.length !== manifest.collections.length || actual.some((entry) => !manifest.collections.some((expected) => expected.name === entry))) throw new AppError("Các collection trong archive không khớp manifest.", 400);
            for (const collection of manifest.collections) {
                if (await db.collection(stage + collection.name).countDocuments() !== collection.count) throw new AppError(`Số bản ghi không khớp: ${collection.name}.`, 400);
            }
            await ensureStage("User");
            const roles = await db.collection(stage + "User").distinct("role");
            if (roles.some((role) => !["ADMIN", "STUDENT", "TEACHER"].includes(role))) throw new AppError("Bản sao lưu có vai trò tài khoản không hợp lệ.", 400);
            const sourceAdmins = await db.collection(stage + "User").find({ role: "ADMIN" }, { projection: { _id: 1 } }).toArray();
            await db.collection(stage + "User").deleteMany({ role: "ADMIN" });
            await batches(db.collection(stage + "User").find({}), async (users) => {
                for (const user of users) {
                    if (!(user._id instanceof ObjectId) || typeof user.name !== "string" || typeof user.email !== "string" || !user.email
                        || typeof user.password !== "string" || !user.password) throw new AppError("Bản sao lưu chứa tài khoản thiếu thông tin hoặc ID không hợp lệ.", 400);
                }
                // Never revive access/media tokens which used the same user IDs.
                await db.collection(stage + "User").bulkWrite(users.map((user) => ({ updateOne: { filter: { _id: user._id }, update: { $set: { credentialVersion: randomUUID() } } } })));
            });
            await ensureStage("RefreshToken");
            await db.collection(stage + "RefreshToken").deleteMany({});
            return sourceAdmins.map((user) => user._id.toHexString());
        },
        async preserveAdmins(actorId, excludedAdmins = []) {
            const admins = await db.collection("User").find({ role: "ADMIN" }).toArray();
            const actor = admins.find((user) => user._id.toHexString() === actorId && !user.isDelete);
            if (!actor) throw new AppError("Tài khoản đang thao tác không còn quyền Admin.", 403);
            await ensureStage("User");
            const users = db.collection(stage + "User");
            await users.deleteMany({ role: "ADMIN" });
            const ids = admins.map((user) => user._id);
            const alternatives = [{ _id: { $in: ids } }];
            const emails = admins.map((user) => user.email).filter((value) => typeof value === "string");
            const codes = admins.map((user) => user.studentCode).filter((value) => typeof value === "string");
            if (emails.length) alternatives.push({ email: { $in: emails } });
            if (codes.length) alternatives.push({ studentCode: { $in: codes } });
            if (await users.findOne({ $or: alternatives }, { collation: { locale: "en", strength: 2 } })) throw new AppError("ID, email hoặc mã tài khoản trong file trùng với Admin hiện tại. Không nhập dữ liệu; Admin được giữ nguyên.", 409);
            if (admins.length) await users.insertMany(admins);
            await ensureStage("RefreshToken");
            const tokens = db.collection(stage + "RefreshToken");
            await tokens.deleteMany({});
            await batches(db.collection("RefreshToken").find({ userId: { $in: ids } }), async (rows) => { await tokens.insertMany(rows); });
            const omitted = excludedAdmins.filter((id) => !ids.some((current) => current.toHexString() === id)).map((id) => new ObjectId(id));
            if (omitted.length && (await stageNames()).includes("Notification")) await db.collection(stage + "Notification").deleteMany({ recipientId: { $in: omitted } });
            return admins;
        },
        async validate() {
            const names = await stageNames();
            for (const model of IMPORT_MODELS) {
                const collection = model.dbName || model.name;
                if (!names.includes(collection)) continue;
                for (const relation of model.fields.filter((field) => field.kind === "object" && field.relationFromFields?.length)) {
                    const field = relation.relationFromFields[0];
                    const target = IMPORT_MODELS.find((entry) => entry.name === relation.type);
                    const bad = await db.collection(stage + collection).aggregate([
                        { $lookup: { from: stage + (target.dbName || target.name), localField: field, foreignField: "_id", as: "__achan_relation" } },
                        { $match: { "__achan_relation.0": { $exists: false } } }, { $limit: 1 }, { $project: { _id: 1 } },
                    ]).hasNext();
                    if (bad) throw new AppError(`Dữ liệu tham chiếu không hợp lệ: ${collection}.${field}.`, 400);
                }
            }
        },
        async summary() {
            return { students: await db.collection(stage + "User").countDocuments({ role: "STUDENT" }), teachers: await db.collection(stage + "User").countDocuments({ role: "TEACHER" }),
                adminsKept: await db.collection("User").countDocuments({ role: "ADMIN" }), courses: await db.collection(stage + "Course").countDocuments(), lessons: await db.collection(stage + "Lesson").countDocuments() };
        },
        async switchPlan() {
            const live = (await list()).filter((entry) => !entry.name.startsWith("system.") && !PREFIX.test(entry.name));
            if (live.some((entry) => entry.type !== "collection" || entry.name.length > 120)) throw new AppError("Database có collection đặc biệt không hỗ trợ thay thế tự động.", 400);
            return { original: live.map((entry) => entry.name), incoming: await stageNames() };
        },
        async activate(plan) {
            for (const collection of plan.original) await rename(collection, before + collection);
            for (const collection of plan.incoming) await rename(stage + collection, collection);
        },
        async rollback(plan) {
            const names = new Set((await list()).map((entry) => entry.name));
            for (const collection of new Set([...plan.original, ...plan.incoming])) {
                if (names.has(before + collection)) {
                    if (names.has(collection)) await rename(collection, stage + collection);
                    await rename(before + collection, collection);
                } else if (!plan.original.includes(collection) && names.has(collection)) await rename(collection, stage + collection);
            }
        },
        async stageAudit(actor, job) {
            await ensureStage("AdminAuditLog");
            await db.collection(stage + "AdminAuditLog").insertOne({ _id: new ObjectId(), actorId: new ObjectId(actor.id), actorName: actor.name,
                entity: "backup", entityId: new ObjectId(id), entityName: job.name, action: "BACKUP_IMPORT", reason: "Thay toàn bộ dữ liệu từ bản sao lưu, giữ nguyên các tài khoản ADMIN trên máy đích",
                after: job.summary, createdAt: new Date() });
        },
        cleanupStage: () => dropPrefix(stage),
        cleanupBefore: () => dropPrefix(before),
    };
}
