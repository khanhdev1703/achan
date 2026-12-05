import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Header } from "tar";
import { extractImportArchive } from "../src/backup/importArchive.js";

const archive = (items) => Buffer.concat([...items.flatMap(({ name, type = "File", data = Buffer.from("data"), linkpath }) => {
    if (type !== "File") data = Buffer.alloc(0);
    const header = new Header({ path: name, type, size: data.length, mode: 0o777, uid: 0, gid: 0, linkpath });
    header.encode();
    return [Buffer.from(header.block), data, Buffer.alloc((512 - data.length % 512) % 512)];
}), Buffer.alloc(1024)]);

test("import archive: chặn traversal, liên kết, thiết bị, file thừa, đường dẫn Windows và bản sao trùng", async (t) => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "achan-tar-test-"));
    t.after(async () => { assert.ok(path.basename(root).startsWith("achan-tar-test-")); await fs.rm(root, { recursive: true, force: true }); });
    let index = 0;
    const malicious = [
        [{ name: "../outside" }], [{ name: "/bundle/manifest.json" }], [{ name: "bundle/../outside" }],
        [{ name: "bundle/uploads/C:/secret" }], [{ name: "bundle\\uploads\\file" }], [{ name: "bundle/uploads/CON" }],
        [{ name: "bundle/uploads/link", type: "SymbolicLink", linkpath: "../../outside" }],
        [{ name: "bundle/uploads/link", type: "Link", linkpath: "../../outside" }],
        [{ name: "bundle/uploads/device", type: "CharacterDevice" }], [{ name: "bundle/.env" }],
        [{ name: "bundle/uploads/file" }, { name: "bundle/uploads/file" }],
        [{ name: "bundle/uploads/file" }, { name: "bundle/uploads/FILE" }],
    ];
    for (const entries of malicious) {
        const file = path.join(root, `input-${index}.tar`);
        await fs.writeFile(file, archive(entries));
        await assert.rejects(extractImportArchive({ archive: file, directory: path.join(root, `out-${index++}`), apiRoot: root, maxBytes: 1024 * 1024 }), /đường dẫn|liên kết|loại tệp|trùng/);
    }
    const file = path.join(root, "oversize.tar");
    await fs.writeFile(file, archive([{ name: "bundle/uploads/file", data: Buffer.alloc(64) }]));
    await assert.rejects(extractImportArchive({ archive: file, directory: path.join(root, "oversize"), apiRoot: root, maxBytes: 32 }), /vượt giới hạn/);
    await assert.rejects(fs.access(path.join(root, "outside")));
});
