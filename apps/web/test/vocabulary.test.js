import test from "node:test";
import assert from "node:assert/strict";
import { cleanVocabularyWords, parseVocabularyTable } from "../src/features/lessons/lib/vocabulary.js";

test("vocabulary table: nhập 20 hàng có tiêu đề, CRLF và dấu Lào từ Word/Excel", () => {
    const rows = Array.from({ length: 20 }, (_, index) => `Từ ${index}\tບ້ານເກີດ\tBạn cợt`);
    const words = parseVocabularyTable(`\uFEFFTiếng Việt\tTiếng Lào\tPhiên âm\r\n${rows.join("\r\n")}\r\n`);
    assert.equal(words.length, 20);
    assert.equal(words[19].vietnamese, "Từ 19");
    assert.equal(words[0].lao, "ບ້ານເກີດ");
    assert.equal(new Set(words.map((word) => word.id)).size, 20);
});

test("vocabulary table: phiên âm có thể trống và từ trùng vẫn giữ nghĩa riêng", () => {
    const words = parseVocabularyTable("Quê quán\tບ້ານເກີດ\t\nQuê hương\tບ້ານເກີດ");
    assert.equal(words.length, 2);
    assert.equal(words[1].phonetic, "");
});

test("vocabulary table: báo đúng dòng hỏng thay vì nhập một phần", () => {
    assert.throws(() => parseVocabularyTable("Quê quán\tບ້ານເກີດ\nThiếu cột"), /Dòng 2/);
    assert.throws(() => parseVocabularyTable("a\tb\tc\td"), /Dòng 1/);
    assert.throws(() => parseVocabularyTable("Tiếng Việt\tTiếng Lào\tPhiên âm"), /Chưa tìm thấy/);
});

test("vocabulary form: bỏ hàng trống, giữ hàng thiếu nghĩa để được báo lỗi khi lưu", () => {
    assert.deepEqual(cleanVocabularyWords([
        { id: "blank", lao: " ", vietnamese: "", phonetic: "" },
        { id: "partial", lao: " ບ້ານເກີດ ", vietnamese: " ", phonetic: "" },
    ]), [{ id: "partial", lao: "ບ້ານເກີດ", vietnamese: "", phonetic: "" }]);
});
