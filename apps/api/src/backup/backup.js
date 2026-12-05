import fs from "node:fs/promises";
import { createReadStream, constants } from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";

const FORMAT = "achan-backup";
const VERSION = 1;
const ARCHIVE = "database.archive.gz";
const MANIFEST = "manifest.json";
const exists = async (file) => fs.lstat(file).then(() => true, (error) => {
    if (error.code === "ENOENT") return false;
    throw error;
});

export function databaseName(uri) {
    // URL cannot parse every MongoDB seed-list URI (multiple host:port pairs).
    const match = /^mongodb(?:\+srv)?:\/\/[^/?#]+\/([^?#]+)(?:\?[^#]*)?$/.exec(uri || "");
    let name;
    try { name = match && decodeURIComponent(match[1]); } catch { /* Invalid URI. */ }
    if (!name || !/^[a-zA-Z0-9_-]{1,63}$/.test(name) || ["admin", "config", "local"].includes(name.toLowerCase())) {
        throw new Error("DATABASE_URL phải chỉ rõ database ứng dụng (tên gồm chữ, số, _ hoặc -); không dùng admin/config/local.");
    }
    return name;
}

export function isWithin(parent, child) {
    const relative = path.relative(parent, child);
    return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

// Resolve existing ancestors too, so an output path through a symlink cannot
// accidentally put a backup inside uploads and recursively copy itself.
async function resolvedPath(file) {
    const absolute = path.resolve(file);
    try { return await fs.realpath(absolute); } catch (error) {
        if (error.code !== "ENOENT") throw error;
        const parent = path.dirname(absolute);
        if (parent === absolute) throw error;
        return path.join(await resolvedPath(parent), path.basename(absolute));
    }
}

async function regularFile(file) {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink > 1) {
        throw new Error(`Chỉ chấp nhận tệp thường, không dùng liên kết: ${file}`);
    }
    return stat;
}

export async function digestFile(file) {
    await regularFile(file);
    const hash = createHash("sha256");
    let bytes = 0;
    for await (const chunk of createReadStream(file)) {
        bytes += chunk.length;
        hash.update(chunk);
    }
    return { bytes, sha256: hash.digest("hex") };
}

// No symlinks, junctions, devices, or sockets in either side of a migration.
async function walk(directory, prefix = "") {
    const stat = await fs.lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`Thư mục không hợp lệ: ${directory}`);
    const result = [];
    for (const entry of (await fs.readdir(directory)).sort()) {
        const relative = prefix ? `${prefix}/${entry}` : entry;
        const file = path.join(directory, entry);
        const info = await fs.lstat(file);
        if (info.isSymbolicLink()) throw new Error(`Không sao lưu liên kết: ${relative}`);
        if (info.isDirectory()) result.push(...await walk(file, relative));
        else {
            await regularFile(file);
            result.push(relative);
        }
    }
    return result;
}

function safeRelative(file) {
    // Portable across Linux and Windows. In particular reject NTFS streams,
    // drive letters and backslashes before resolving a manifest-controlled path.
    return typeof file === "string" && file.length > 0 && !/[\\:<>"|?*\x00-\x1f]/.test(file)
        && file.split("/").every((part) => part && part !== "." && part !== ".." && !/[. ]$/.test(part)
            && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}

function validateManifest(manifest) {
    if (manifest?.format !== FORMAT || manifest.version !== VERSION || !Array.isArray(manifest.files)) {
        throw new Error("Định dạng/phiên bản bản sao lưu không được hỗ trợ.");
    }
    if (databaseName(`mongodb://localhost/${manifest.database}`) !== manifest.database) {
        throw new Error("Tên database trong manifest không hợp lệ.");
    }
    if (!/^[a-f0-9]{64}$/.test(manifest.schemaSha256 || "") || !Array.isArray(manifest.collections)) {
        throw new Error("Manifest thiếu schema hoặc danh sách collection.");
    }
    const names = new Set();
    for (const collection of manifest.collections) {
        if (typeof collection.name !== "string" || !collection.name || names.has(collection.name)
            || !Number.isSafeInteger(collection.count) || collection.count < 0) {
            throw new Error("Danh sách collection trong manifest không hợp lệ.");
        }
        names.add(collection.name);
    }
    const paths = new Set();
    for (const file of manifest.files) {
        if (!safeRelative(file.path) || (file.path !== ARCHIVE && !file.path.startsWith("uploads/"))
            || !Number.isSafeInteger(file.bytes) || file.bytes < 0 || !/^[a-f0-9]{64}$/.test(file.sha256 || "")) {
            throw new Error("Đường dẫn hoặc mã kiểm tra tệp trong manifest không hợp lệ.");
        }
        const key = file.path.toLowerCase();
        if (paths.has(key)) throw new Error("Manifest có đường dẫn trùng nhau.");
        paths.add(key);
    }
    if (!paths.has(ARCHIVE) || manifest.files.find((file) => file.path === ARCHIVE)?.bytes === 0) {
        throw new Error("Bản sao lưu thiếu database archive.");
    }
}

export async function verifyBackup(directory, { log = () => {} } = {}) {
    const root = path.resolve(directory);
    // Walk the backup tree before reading any manifest-controlled paths.
    const actual = await walk(root);
    if (!(await regularFile(path.join(root, MANIFEST))).size || (await fs.stat(path.join(root, MANIFEST))).size > 64 * 1024 * 1024) {
        throw new Error("Manifest rỗng hoặc quá lớn.");
    }
    const manifest = JSON.parse(await fs.readFile(path.join(root, MANIFEST), "utf8"));
    validateManifest(manifest);
    const expected = [MANIFEST, ...manifest.files.map((file) => file.path)].sort();
    if (JSON.stringify(actual.sort()) !== JSON.stringify(expected)) {
        throw new Error("Bản sao lưu thiếu tệp hoặc có tệp thừa; hãy chép lại đầy đủ.");
    }
    for (const file of manifest.files) {
        const digest = await digestFile(path.join(root, ...file.path.split("/")));
        if (digest.bytes !== file.bytes || digest.sha256 !== file.sha256) {
            throw new Error(`Tệp bị hỏng hoặc chưa chép đủ: ${file.path}`);
        }
        log(`Đã kiểm tra: ${file.path}`);
    }
    return manifest;
}

// Never put credentials in process arguments or echo tool output, which may
// contain the URI/password. A private config is removed even when a tool fails.
export async function runMongoTool(tool, args, uri, { signal } = {}) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "achan-mongo-"));
    await fs.chmod(directory, 0o700);
    const config = path.join(directory, "connection.yml");
    try {
        await fs.writeFile(config, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600, flag: "wx" });
        await new Promise((resolve, reject) => {
            let failure;
            const child = spawn(tool, [`--config=${config}`, ...args], {
                shell: false, windowsHide: true, stdio: "ignore", signal,
            });
            // Allow normal Ctrl+C/shutdown to close the child and reach finally.
            const stop = () => child.kill("SIGTERM");
            process.once("SIGINT", stop);
            process.once("SIGTERM", stop);
            child.once("close", () => {
                process.removeListener("SIGINT", stop);
                process.removeListener("SIGTERM", stop);
            });
            child.once("error", () => { failure = new Error(`Không chạy được ${tool}. Kiểm tra MongoDB Database Tools, dung lượng ổ đĩa hoặc tác vụ đã bị dừng.`); });
            child.once("close", (code) => failure ? reject(failure) : code === 0 ? resolve() : reject(new Error(
                `${tool} thất bại (mã ${code}). Kiểm tra kết nối, quyền MongoDB, phiên bản Database Tools và dung lượng ổ đĩa.`,
            )));
        });
    } finally {
        // Delete only the known private config and its now-empty directory.
        await fs.unlink(config).catch((error) => { if (error.code !== "ENOENT") throw error; });
        await fs.rmdir(directory);
    }
}

export async function openDatabase(uri) {
    const { PrismaClient } = await import("@prisma/client");
    const client = new PrismaClient({ datasources: { db: { url: uri } } });
    return {
        async inventory() {
            const result = await client.$runCommandRaw({ listCollections: 1, nameOnly: true, cursor: { batchSize: 1000 } });
            if (String(result.cursor.id?.$numberLong || result.cursor.id || "0") !== "0") {
                throw new Error("Database có quá nhiều collection để kiểm tra an toàn.");
            }
            const collections = [];
            for (const entry of result.cursor.firstBatch) {
                if (entry.name.startsWith("system.")) continue;
                if (entry.type !== "collection") throw new Error("Luồng di chuyển này chỉ hỗ trợ collection thông thường.");
                const count = await client.$runCommandRaw({ count: entry.name, query: {} });
                const n = Number(count.n?.$numberLong ?? count.n);
                if (!Number.isSafeInteger(n) || n < 0) throw new Error("Không đọc được số bản ghi của collection.");
                collections.push({ name: entry.name, count: n });
            }
            return collections.sort((a, b) => a.name.localeCompare(b.name));
        },
        close: () => client.$disconnect(),
    };
}

async function copyFiles(source, target, files) {
    for (const file of files) {
        const src = path.join(source, ...file.split("/"));
        const dst = path.join(target, ...file.split("/"));
        await regularFile(src);
        await fs.mkdir(path.dirname(dst), { recursive: true, mode: 0o700 });
        await fs.copyFile(src, dst, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
        await fs.chmod(dst, 0o600);
    }
}

function requireOffline(offline) {
    if (offline !== true) throw new Error("Dừng toàn bộ API/worker ghi dữ liệu trước, rồi thêm --offline để xác nhận.");
}

export async function schemaHash(apiRoot) {
    const schema = await fs.readFile(path.join(apiRoot, "prisma/schema.prisma"), "utf8");
    return createHash("sha256").update(schema.replace(/\r\n/g, "\n")).digest("hex");
}

async function removeEmptyTree(directory) {
    for (const entry of await fs.readdir(directory)) {
        // Only the known staging tree; rmdir refuses to delete any remaining file.
        await removeEmptyTree(path.join(directory, entry));
    }
    await fs.rmdir(directory);
}

export async function createBackup({ apiRoot, output, uri, offline, log = () => {}, runTool = runMongoTool, connect = openDatabase }) {
    requireOffline(offline);
    const database = databaseName(uri);
    const uploads = await resolvedPath(path.join(apiRoot, "uploads"));
    const root = await resolvedPath(output);
    if (isWithin(uploads, root) || isWithin(root, uploads)) throw new Error("Thư mục backup phải tách biệt với uploads.");
    if (!await exists(uploads)) throw new Error("Không tìm thấy uploads; kiểm tra đúng thư mục API/volume trước khi sao lưu.");
    const sourceFiles = await walk(uploads);
    for (const file of sourceFiles) if (!safeRelative(file)) throw new Error(`Tên tệp không hỗ trợ di chuyển: ${file}`);
    const schemaSha256 = await schemaHash(apiRoot);
    await fs.mkdir(path.dirname(root), { recursive: true, mode: 0o700 });
    // Exclusive directory creation: never modify or delete an existing backup.
    await fs.mkdir(root, { mode: 0o700 });
    let db;
    try {
        db = await connect(uri);
        const collections = await db.inventory();
        if (collections.some((entry) => /^__achan_(?:stage|before)_/.test(entry.name))) throw new Error("Còn dữ liệu tạm của import. Hãy hoàn tất hoặc hủy import trước khi sao lưu.");
        log(`Đang sao lưu MongoDB (${collections.length} collection)...`);
        await runTool("mongodump", [`--db=${database}`, `--archive=${path.join(root, ARCHIVE)}`, "--gzip"], uri);
        await fs.chmod(path.join(root, ARCHIVE), 0o600);
        log(`Đang chép ${sourceFiles.length} tệp học liệu...`);
        await fs.mkdir(path.join(root, "uploads"), { mode: 0o700 });
        await copyFiles(uploads, path.join(root, "uploads"), sourceFiles);
        const files = [];
        for (const file of [ARCHIVE, ...sourceFiles.map((name) => `uploads/${name}`)]) {
            files.push({ path: file, ...await digestFile(path.join(root, ...file.split("/"))) });
        }
        // Detect common mistakes where a writer was left running. Offline mode
        // remains necessary: counts alone cannot detect every concurrent update.
        if (JSON.stringify(collections) !== JSON.stringify(await db.inventory())
            || JSON.stringify(sourceFiles) !== JSON.stringify(await walk(uploads))) {
            throw new Error("Dữ liệu thay đổi trong lúc sao lưu. Dừng toàn bộ tiến trình ghi rồi tạo bản mới.");
        }
        for (const file of files.filter((entry) => entry.path.startsWith("uploads/"))) {
            const current = await digestFile(path.join(uploads, ...file.path.slice(8).split("/")));
            if (current.sha256 !== file.sha256 || current.bytes !== file.bytes) throw new Error(`Tệp nguồn thay đổi: ${file.path}`);
        }
        const manifest = { format: FORMAT, version: VERSION, createdAt: new Date().toISOString(), database, schemaSha256, collections, files };
        validateManifest(manifest);
        // The manifest is the completion marker; interrupted backups cannot verify.
        await fs.writeFile(path.join(root, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600, flag: "wx" });
        log(`Sao lưu hoàn tất: ${root}`);
        return manifest;
    } catch (error) {
        // Keep incomplete files for diagnostics. Never present them as complete.
        log(`Sao lưu chưa hoàn tất. Không dùng thư mục này để khôi phục: ${root}`);
        throw error;
    } finally {
        await db?.close();
    }
}

export async function restoreBackup({ apiRoot, source, uri, offline, confirmDatabase, log = () => {}, runTool = runMongoTool, connect = openDatabase }) {
    requireOffline(offline);
    const database = databaseName(uri);
    if (confirmDatabase !== database) throw new Error(`Cần --confirm-database ${database} để xác nhận database đích.`);
    const root = await resolvedPath(source);
    const uploads = await resolvedPath(path.join(apiRoot, "uploads"));
    if (isWithin(root, uploads) || isWithin(uploads, root)) throw new Error("Thư mục backup phải tách biệt với uploads.");
    log("Đang kiểm tra toàn bộ bản sao lưu trước khi khôi phục...");
    const manifest = await verifyBackup(root);
    if (await schemaHash(apiRoot) !== manifest.schemaSha256) {
        throw new Error("Schema khác bản sao lưu. Dùng cùng phiên bản mã nguồn ở hai máy, khôi phục xong mới nâng cấp.");
    }
    if (await exists(uploads) && (await walk(uploads)).length) throw new Error("uploads đích còn tệp; hãy dùng thư mục/volume trống.");
    const db = await connect(uri);
    let stage;
    let targetChanged = false;
    try {
        if ((await db.inventory()).some((collection) => collection.count > 0)) {
            throw new Error("Database đích đã có dữ liệu. Chọn database mới/trống; công cụ không ghi đè dữ liệu hiện có.");
        }
        const args = [
            `--archive=${path.join(root, ARCHIVE)}`, "--gzip", "--stopOnError",
            `--nsInclude=${manifest.database}.*`, `--nsFrom=${manifest.database}.*`, `--nsTo=${database}.*`,
        ];
        // Check that the native tool can read the archive before copying/restoring.
        await runTool("mongorestore", [...args, "--dryRun"], uri);
        // Stage on the uploads filesystem, including when uploads is a Docker
        // volume. Publishing below uses hard links without another video copy.
        await fs.mkdir(uploads, { recursive: true, mode: 0o700 });
        stage = path.join(uploads, `.achan-restore-${randomUUID()}`);
        await fs.mkdir(stage, { mode: 0o700 });
        // Fail before database writes on filesystems without hard-link support.
        const probe = path.join(stage, ".link-probe");
        await fs.writeFile(probe, "", { flag: "wx", mode: 0o600 });
        await fs.link(probe, `${probe}-linked`);
        await fs.unlink(`${probe}-linked`);
        await fs.unlink(probe);
        const media = manifest.files.filter((file) => file.path.startsWith("uploads/"));
        log(`Đang chuẩn bị ${media.length} tệp học liệu...`);
        await copyFiles(path.join(root, "uploads"), stage, media.map((file) => file.path.slice(8)));
        for (const file of media) {
            const copied = await digestFile(path.join(stage, ...file.path.slice(8).split("/")));
            if (copied.sha256 !== file.sha256 || copied.bytes !== file.bytes) throw new Error(`Chép tệp thất bại: ${file.path}`);
        }
        // Recheck immediately before the first database mutation.
        if ((await db.inventory()).some((collection) => collection.count > 0)) throw new Error("Database đích vừa phát sinh dữ liệu; dừng khôi phục.");
        log(`Đang khôi phục MongoDB vào ${database}...`);
        targetChanged = true;
        await runTool("mongorestore", args, uri);
        const restored = await db.inventory();
        for (const expected of manifest.collections) {
            if (restored.find((entry) => entry.name === expected.name)?.count !== expected.count) {
                throw new Error(`Số bản ghi sau khôi phục không khớp: ${expected.name}`);
            }
        }
        if (restored.some((entry) => entry.count > 0 && !manifest.collections.some((expected) => expected.name === entry.name))) {
            throw new Error("Database đích có collection ngoài bản sao lưu.");
        }
        const stageName = path.basename(stage);
        if ((await walk(uploads)).some((file) => !file.startsWith(`${stageName}/`))) {
            throw new Error("uploads đích vừa phát sinh tệp; dừng khôi phục.");
        }
        for (const file of media) {
            const relative = file.path.slice(8).split("/");
            const src = path.join(stage, ...relative);
            const dst = path.join(uploads, ...relative);
            await fs.mkdir(path.dirname(dst), { recursive: true, mode: 0o700 });
            // link fails if a destination already exists, unlike rename. Both
            // paths are inside uploads, so no cross-volume rename is needed.
            await fs.link(src, dst);
            await fs.unlink(src);
        }
        await removeEmptyTree(stage);
        stage = null;
        log("Khôi phục hoàn tất. Đã đối chiếu số bản ghi và SHA-256 học liệu.");
        return manifest;
    } catch (error) {
        if (targetChanged) log("Khôi phục chưa hoàn tất. Giữ API tắt; database đích có thể đã được ghi một phần. Thử lại với database trống khác, không khởi chạy ứng dụng trên dữ liệu dở dang.");
        if (stage) log(`Học liệu tạm được giữ tại: ${stage}`);
        throw error;
    } finally {
        await db.close();
    }
}
