// src/modules/quizzes/quiz.service.js

import quizRepository from "./quiz.repository.js";
import learningService from "../learning/learning.service.js";
import lessonRepository from "../lessons/lesson.repository.js";

const MAX_QUESTIONS = 50;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// ==========================================
// Validate đề trắc nghiệm do giáo viên gửi lên
// ==========================================

const normalizeQuizPayload = (payload = {}) => {
    const title = payload.title?.trim();

    if (!title) {
        throw createError(
            "Vui lòng nhập tên đề trắc nghiệm.",
            400
        );
    }

    let passingScore = 70;

    if (payload.passingScore !== undefined) {
        passingScore = Number(payload.passingScore);

        if (
            !Number.isInteger(passingScore) ||
            passingScore < 0 ||
            passingScore > 100
        ) {
            throw createError(
                "Điểm đạt phải là số nguyên từ 0 đến 100.",
                400
            );
        }
    }

    const rawQuestions = Array.isArray(payload.questions)
        ? payload.questions
        : [];

    if (rawQuestions.length === 0) {
        throw createError(
            "Đề cần ít nhất 1 câu hỏi.",
            400
        );
    }

    if (rawQuestions.length > MAX_QUESTIONS) {
        throw createError(
            `Đề tối đa ${MAX_QUESTIONS} câu hỏi.`,
            400
        );
    }

    const questions = rawQuestions.map(
        (question, questionIndex) => {
            const content = question?.content?.trim();

            if (!content) {
                throw createError(
                    `Câu ${questionIndex + 1} chưa có nội dung.`,
                    400
                );
            }

            const rawOptions = Array.isArray(
                question?.options
            )
                ? question.options
                : [];

            if (
                rawOptions.length < MIN_OPTIONS ||
                rawOptions.length > MAX_OPTIONS
            ) {
                throw createError(
                    `Câu ${questionIndex + 1} cần từ ${MIN_OPTIONS} đến ${MAX_OPTIONS} đáp án.`,
                    400
                );
            }

            const options = rawOptions.map(
                (option) => ({
                    content: option?.content?.trim() ?? "",
                    isCorrect: Boolean(option?.isCorrect),
                })
            );

            if (options.some((option) => !option.content)) {
                throw createError(
                    `Câu ${questionIndex + 1} có đáp án để trống.`,
                    400
                );
            }

            const correctCount = options.filter(
                (option) => option.isCorrect
            ).length;

            if (correctCount !== 1) {
                throw createError(
                    `Câu ${questionIndex + 1} phải có đúng 1 đáp án đúng.`,
                    400
                );
            }

            return {
                content,
                explanation:
                    question?.explanation?.trim() || null,
                options,
            };
        }
    );

    return {
        title,
        description: payload.description?.trim() || null,
        passingScore,
        isShuffled: Boolean(payload.isShuffled),
        questions,
    };
};

// ==========================================
// Quyền của giáo viên trên bài học
// ==========================================

const assertTeacherOwnsLesson = async ({
    lessonId,
    teacherId,
}) => {
    const lesson =
        await lessonRepository.findByIdWithCourse(lessonId);

    if (!lesson) {
        throw createError(
            "Không tìm thấy bài học.",
            404
        );
    }

    if (!lesson.course || lesson.course.isDelete) {
        throw createError(
            "Khóa học đã bị xóa.",
            404
        );
    }

    if (lesson.course.teacherId !== teacherId) {
        throw createError(
            "Bạn không có quyền quản lý đề trắc nghiệm của bài học này.",
            403
        );
    }

    return lesson;
};

// ==========================================
// Chuyển đề sang dạng an toàn cho học sinh
// (không lộ đáp án đúng, không lộ giải thích)
// ==========================================

const shuffleArray = (items) => {
    const shuffled = [...items];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [
            shuffled[swapIndex],
            shuffled[index],
        ];
    }

    return shuffled;
};

const toStudentQuiz = (quiz) => {
    const questions = quiz.isShuffled
        ? shuffleArray(quiz.questions)
        : quiz.questions;

    return {
        id: quiz.id,
        lessonId: quiz.lessonId,
        title: quiz.title,
        description: quiz.description,
        passingScore: quiz.passingScore,
        totalQuestions: questions.length,
        questions: questions.map((question) => {
            const options = quiz.isShuffled
                ? shuffleArray(question.options)
                : question.options;

            return {
                id: question.id,
                content: question.content,
                order: question.order,
                options: options.map((option) => ({
                    id: option.id,
                    content: option.content,
                    order: option.order,
                })),
            };
        }),
    };
};

const toReview = (attempt, passingScore) => ({
    id: attempt.id,
    submittedAt: attempt.submittedAt,
    score: attempt.score ?? 0,
    correctCount: attempt.correctCount,
    totalQuestions: attempt.totalQuestions,
    passingScore,
    passed: (attempt.score ?? 0) >= passingScore,
    answers: (attempt.answers ?? []).map((answer) => ({
        questionId: answer.questionId,
        order: answer.order,
        questionContent: answer.questionContent,
        selectedOptionId: answer.selectedOptionId,
        selectedContent: answer.selectedContent,
        correctOptionId: answer.correctOptionId,
        correctContent: answer.correctContent,
        explanation: answer.explanation,
        isCorrect: answer.isCorrect,
    })),
});

const getPublishedQuiz = async (lessonId) => {
    const quiz = await quizRepository.findByLessonId(lessonId);

    if (!quiz || !quiz.isPublished) {
        throw createError(
            "Bài học này chưa có đề ôn tập.",
            404
        );
    }

    if (quiz.questions.length === 0) {
        throw createError(
            "Bài học này chưa có đề ôn tập.",
            404
        );
    }

    return quiz;
};

const assertStudentAttempt = (attempt, studentId) => {
    if (!attempt) {
        throw createError(
            "Không tìm thấy bài làm.",
            404
        );
    }

    if (attempt.studentId !== studentId) {
        throw createError(
            "Bạn không có quyền xem bài làm này.",
            403
        );
    }
};

const quizService = {
    // ==========================================
    // TEACHER
    // ==========================================

    async getQuizForTeacher({
        lessonId,
        teacherId,
    }) {
        await assertTeacherOwnsLesson({
            lessonId,
            teacherId,
        });

        const quiz =
            await quizRepository.findByLessonId(lessonId);

        if (!quiz) {
            return {
                quiz: null,
                stats: {
                    attemptCount: 0,
                    averageScore: 0,
                },
            };
        }

        const stats = await quizRepository.getStats(quiz.id);

        return { quiz, stats };
    },

    async saveQuiz({
        lessonId,
        teacherId,
        payload,
    }) {
        await assertTeacherOwnsLesson({
            lessonId,
            teacherId,
        });

        const data = normalizeQuizPayload(payload);

        const existing =
            await quizRepository.findByLessonId(lessonId);

        let quizId;

        if (existing) {
            quizId = existing.id;

            await quizRepository.update({
                lessonId,
                data: {
                    title: data.title,
                    description: data.description,
                    passingScore: data.passingScore,
                    isShuffled: data.isShuffled,
                },
            });
        } else {
            const quiz = await quizRepository.create({
                lessonId,
                data: {
                    title: data.title,
                    description: data.description,
                    passingScore: data.passingScore,
                    isShuffled: data.isShuffled,
                    isPublished: false,
                },
            });

            quizId = quiz.id;
        }

        await quizRepository.deleteQuestionsByQuizId(quizId);

        for (let index = 0; index < data.questions.length; index += 1) {
            await quizRepository.createQuestion({
                quizId,
                question: data.questions[index],
                order: index,
            });
        }

        // Đề đang publish mà bị sửa thì giữ nguyên trạng thái publish.
        const quiz =
            await quizRepository.findByLessonId(lessonId);

        return quiz;
    },

    async setPublished({
        lessonId,
        teacherId,
        isPublished,
    }) {
        await assertTeacherOwnsLesson({
            lessonId,
            teacherId,
        });

        const quiz =
            await quizRepository.findByLessonId(lessonId);

        if (!quiz) {
            throw createError(
                "Bài học này chưa có đề ôn tập.",
                404
            );
        }

        if (isPublished && quiz.questions.length === 0) {
            throw createError(
                "Đề chưa có câu hỏi nên chưa thể mở cho học sinh.",
                400
            );
        }

        const updated = await quizRepository.update({
            lessonId,
            data: {
                isPublished: Boolean(isPublished),
                // Đề bị ẩn thì không thể là điều kiện hoàn thành.
                ...(isPublished
                    ? {}
                    : {
                        requiresPassForCompletion: false,
                    }),
            },
        });

        return updated;
    },

    async setRequiresPassForCompletion({
        lessonId,
        teacherId,
        required,
    }) {
        await assertTeacherOwnsLesson({
            lessonId,
            teacherId,
        });

        const quiz =
            await quizRepository.findByLessonId(lessonId);

        if (!quiz) {
            throw createError(
                "Bài học này chưa có đề ôn tập.",
                404
            );
        }

        if (required) {
            if (!quiz.isPublished) {
                throw createError(
                    "Hãy mở đề cho học sinh trước khi bắt buộc đạt đề.",
                    400
                );
            }

            if (quiz.questions.length === 0) {
                throw createError(
                    "Đề chưa có câu hỏi nên chưa thể bắt buộc.",
                    400
                );
            }
        }

        return quizRepository.update({
            lessonId,
            data: {
                requiresPassForCompletion: Boolean(
                    required
                ),
            },
        });
    },

    async deleteQuiz({ lessonId, teacherId }) {
        await assertTeacherOwnsLesson({
            lessonId,
            teacherId,
        });

        const quiz =
            await quizRepository.findByLessonId(lessonId);

        if (!quiz) return;

        const attemptIds =
            await quizRepository.findAttemptIdsByQuizId(
                quiz.id
            );

        if (attemptIds.length > 0) {
            await quizRepository.deleteAnswersByAttemptIds(
                attemptIds
            );

            await quizRepository.deleteAttemptsByQuizId(
                quiz.id
            );
        }

        await quizRepository.deleteQuestionsByQuizId(quiz.id);

        await quizRepository.deleteByLessonId(lessonId);
    },

    // ==========================================
    // STUDENT
    // ==========================================

    async getQuizForStudent({
        lessonId,
        studentId,
    }) {
        const { isPreview } = await learningService.assertLessonAccess({
            lessonId,
            studentId,
        });

        const quiz = await getPublishedQuiz(lessonId);

        const [bestScore, attemptCount] =
            isPreview ? [null, 0] : await Promise.all([
                quizRepository.findBestScore({
                    quizId: quiz.id,
                    studentId,
                }),
                quizRepository.countSubmittedAttempts({
                    quizId: quiz.id,
                    studentId,
                }),
            ]);

        return {
            quiz: toStudentQuiz(quiz),
            bestScore,
            attemptCount,
        };
    },

    async submitAttempt({ lessonId, studentId, answers, submissionId }) {
        if (typeof submissionId !== "string" || !/^[a-f0-9]{24}$/.test(submissionId)) {
            throw createError("Mã nộp bài không hợp lệ. Vui lòng mở lại bài.", 400);
        }
        const { isPreview } = await learningService.assertLessonAccess({ lessonId, studentId });
        const quiz = await quizRepository.findByLessonId(lessonId);
        if (!quiz) throw createError("Không tìm thấy đề trắc nghiệm.", 404);

        const existing = isPreview ? null : await quizRepository.findAttemptById(submissionId);
        if (existing) {
            assertStudentAttempt(existing, studentId);
            if (existing.quizId !== quiz.id || !existing.submittedAt) {
                throw createError("Mã nộp bài đã được sử dụng. Vui lòng mở lại bài.", 409);
            }
            return toReview(existing, quiz.passingScore);
        }
        if (!quiz.isPublished || quiz.questions.length === 0) {
            throw createError("Đề ôn tập hiện không khả dụng. Vui lòng mở lại bài.", 409);
        }
        if (!Array.isArray(answers) || answers.length > MAX_QUESTIONS) {
            throw createError("Danh sách đáp án nộp bài không hợp lệ.", 400);
        }

        const questionMap = new Map(quiz.questions.map((question) => [question.id, question]));
        const selected = new Map();
        for (const answer of answers) {
            const question = questionMap.get(answer?.questionId);
            const option = question?.options.find((item) => item.id === answer?.selectedOptionId);
            if (!question || !option || selected.has(question.id)) {
                throw createError("Đáp án không thuộc đề hoặc bị trùng câu hỏi. Vui lòng kiểm tra lại.", 400);
            }
            selected.set(question.id, option);
        }

        // Snapshot every question from this submission, including unanswered ones.
        // Old draft answers are never used to grade the new submission.
        const snapshots = quiz.questions.map((question) => {
            const correct = question.options.find((option) => option.isCorrect);
            if (!correct) throw createError("Đề ôn tập đã thay đổi. Vui lòng mở lại bài.", 409);
            const option = selected.get(question.id);
            return {
                questionId: question.id,
                order: question.order,
                questionContent: question.content,
                selectedOptionId: option?.id ?? null,
                selectedContent: option?.content ?? null,
                correctOptionId: correct.id,
                correctContent: correct.content,
                explanation: question.explanation ?? null,
                isCorrect: option?.id === correct.id,
            };
        });
        const correctCount = snapshots.filter((answer) => answer.isCorrect).length;
        const totalQuestions = snapshots.length;
        const score = Math.round((correctCount / totalQuestions) * 100);
        const submittedAt = new Date();
        // Preview submissions are graded in memory and never become saved attempts.
        if (isPreview) {
            return {
                ...toReview({
                    id: submissionId, submittedAt, answers: snapshots,
                    correctCount, totalQuestions, score,
                }, quiz.passingScore),
                lessonCompletion: null,
            };
        }
        const review = await quizRepository.createSubmittedAttempt({
            attemptId: submissionId, quizId: quiz.id, studentId,
            answers: snapshots, submittedAt, correctCount, totalQuestions, score,
        });

        await learningService.recordStudyActivity({
            studentId, now: submittedAt, quizSubmissions: 1,
        });
        let lessonCompletion = null;
        if (review.score >= quiz.passingScore) {
            try {
                lessonCompletion = await learningService.refreshLessonCompletion({
                    lessonId: quiz.lessonId, studentId,
                });
            } catch (completionError) {
                console.error("Sync lesson completion error:", completionError);
            }
        }
        return { ...toReview(review, quiz.passingScore), lessonCompletion };
    },

    async getAttemptResult({ attemptId, studentId }) {
        const attempt =
            await quizRepository.findAttemptById(attemptId);

        assertStudentAttempt(attempt, studentId);

        if (!attempt.submittedAt) {
            throw createError(
                "Bài làm chưa được nộp.",
                400
            );
        }

        return toReview(
            attempt,
            attempt.quiz?.passingScore ?? 70
        );
    },
};

export default quizService;
