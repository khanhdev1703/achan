import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import dotenv from "dotenv";
import { createBackup, restoreBackup, verifyBackup } from "../src/backup/backup.js";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(apiRoot, ".env"), quiet: true });

const help = `Sao lưu và chuyển máy chủ Achan (chạy trong apps/api)

  npm run backup:create -- --offline --out /duong-dan/achan-backup
  npm run backup:verify -- --from /duong-dan/achan-backup
  npm run backup:restore -- --offline --from /duong-dan/achan-backup --confirm-database achan_new

create/restore đọc DATABASE_URL từ môi trường hoặc apps/api/.env.
--offline: xác nhận đã dừng mọi API/worker ghi vào database và uploads.
restore chỉ dùng database và uploads trống, cùng schema với máy nguồn.
verify chỉ đọc tệp, không cần MongoDB. Xem docs/backup-and-migration.md.
`;

try {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: { out: { type: "string" }, from: { type: "string" }, offline: { type: "boolean" },
            "confirm-database": { type: "string" }, help: { type: "boolean", short: "h" } },
    });
    const [command] = positionals;
    if (values.help || !command) console.log(help);
    else {
        const allowed = { create: ["out", "offline"], verify: ["from"], restore: ["from", "offline", "confirm-database"] }[command];
        if (!allowed || positionals.length !== 1 || Object.keys(values).some((key) => !allowed.includes(key))) {
            throw new Error("Lệnh/tham số không hợp lệ. Dùng --help để xem hướng dẫn.");
        }
        const options = { apiRoot, uri: process.env.DATABASE_URL, offline: values.offline, log: console.log };
        if (command === "create") {
            if (!values.out?.trim()) throw new Error("Thiếu --out <thư mục mới>.");
            await createBackup({ ...options, output: path.resolve(values.out) });
        } else {
            if (!values.from?.trim()) throw new Error("Thiếu --from <thư mục backup>.");
            if (command === "verify") {
                const manifest = await verifyBackup(path.resolve(values.from));
                console.log(`Bản sao lưu hợp lệ: ${manifest.files.length} tệp, ${manifest.collections.length} collection, tạo ${manifest.createdAt}.`);
            } else {
                await restoreBackup({ ...options, source: path.resolve(values.from), confirmDatabase: values["confirm-database"] });
            }
        }
    }
} catch (error) {
    // Database/driver errors can include credentials; print only our own errors.
    console.error(error.constructor === Error || error instanceof SyntaxError
        ? error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[MongoDB URI đã ẩn]")
        : "Không hoàn tất thao tác. Kiểm tra DATABASE_URL, quyền truy cập, kết nối và đường dẫn tệp.");
    process.exitCode = 1;
}
