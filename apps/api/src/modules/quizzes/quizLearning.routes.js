// src/modules/quizzes/quizLearning.routes.js
// Học sinh làm đề trắc nghiệm ôn tập.

import { Router } from "express";

import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";

import quizController from "./quiz.controller.js";

const router = Router();

router.use(auth);
router.use(authorize("STUDENT"));

router.get(
    "/lessons/:lessonId/quiz",
    quizController.getQuizForStudent
);

router.get(
    "/quiz-attempts/:attemptId",
    quizController.getAttemptResult
);

router.post(
    "/lessons/:lessonId/quiz/submit",
    quizController.submitAttempt
);

export default router;
