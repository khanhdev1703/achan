export const MAX_VOCABULARY_WORDS = 200;

export const blankVocabularyWord = () => ({
    id: crypto.randomUUID(), lao: "", vietnamese: "", phonetic: "",
});

export const cleanVocabularyWords = (words) => words
    .map(({ id, lao, vietnamese, phonetic }) => ({
        id, lao: lao.trim(), vietnamese: vietnamese.trim(), phonetic: phonetic.trim(),
    }))
    .filter((word) => word.lao || word.vietnamese || word.phonetic);

export const parseVocabularyTable = (text) => {
    const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
    const words = [];
    lines.forEach((line, index) => {
        if (!line.trim()) return;
        const cells = line.split("\t").map((cell) => cell.trim());
        if (words.length === 0 && /^tiếng việt$/iu.test(cells[0]) && /^tiếng lào$/iu.test(cells[1] ?? "")) return;
        if (cells.length < 2 || cells.length > 3 || !cells[0] || !cells[1]) {
            throw new Error(`Dòng ${index + 1}: cần các cột Tiếng Việt, Tiếng Lào và Phiên âm (có thể để trống).`);
        }
        if (cells[0].length > 500 || cells[1].length > 300 || (cells[2]?.length ?? 0) > 300) {
            throw new Error(`Dòng ${index + 1} quá dài. Vui lòng kiểm tra nội dung từng cột.`);
        }
        words.push({ ...blankVocabularyWord(), vietnamese: cells[0], lao: cells[1], phonetic: cells[2] ?? "" });
    });
    if (!words.length) throw new Error("Chưa tìm thấy từ vựng trong bảng đã dán.");
    if (words.length > MAX_VOCABULARY_WORDS) throw new Error(`Mỗi bài hỗ trợ tối đa ${MAX_VOCABULARY_WORDS} từ.`);
    return words;
};
