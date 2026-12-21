import { Router } from "express";
import {
  StartAttemptSchema,
  SubmitAttemptSchema,
  type SubmitAttemptInput,
} from "@quiz/shared";
import { z } from "zod";
import { AppError } from "../middleware/error";
import { authenticate } from "../middleware/auth";
import { asyncHandler } from "../middleware/async";
import { validateBody, validateParams } from "../middleware/validate";
import { supabaseAdmin } from "../lib/supabase";

export const attemptsRouter = Router();

const QuizParamsSchema = z.object({ id: z.string().uuid() });
const AttemptParamsSchema = z.object({ attemptId: z.string().uuid() });

interface QuestionWithOptions {
  id: string;
  prompt: string;
  question_type: "single" | "multiple" | "boolean";
  points: number;
  question_options: Array<{
    id: string;
    option_text: string;
    order_index: number;
    is_correct: boolean;
  }>;
}

attemptsRouter.post(
  "/quizzes/:id/attempts/start",
  authenticate,
  validateParams(QuizParamsSchema),
  validateBody(StartAttemptSchema),
  asyncHandler(async (req, res) => {
    const quizId = req.params.id;
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("id,time_limit_sec,is_published")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz || !quiz.is_published) {
      throw new AppError("Quiz not found", 404);
    }

    const startedAt = new Date().toISOString();
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("attempts")
      .insert({
        quiz_id: quizId,
        user_id: req.user!.id,
        status: "in_progress",
        started_at: startedAt,
      })
      .select("id,started_at")
      .single();

    if (attemptError) throw attemptError;

    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("questions")
      .select(
        "id,prompt,question_type,points,order_index,question_options(id,option_text,order_index)",
      )
      .eq("quiz_id", quizId)
      .order("order_index", { ascending: true });

    if (questionsError) throw questionsError;

    const safeQuestions = (questions ?? []).map((question) => ({
      id: question.id,
      prompt: question.prompt,
      question_type: question.question_type,
      points: question.points,
      order_index: question.order_index,
      options: (question.question_options ?? [])
        .map((option) => ({
          id: option.id,
          option_text: option.option_text,
          order_index: option.order_index,
        }))
        .sort(
          (left, right) =>
            (left.order_index ?? 0) - (right.order_index ?? 0),
        ),
    }));

    res.status(201).json({
      attemptId: attempt.id,
      started_at: attempt.started_at,
      time_limit_sec: quiz.time_limit_sec,
      questions: safeQuestions,
    });
  }),
);

attemptsRouter.post(
  "/attempts/:attemptId/submit",
  authenticate,
  validateParams(AttemptParamsSchema),
  validateBody(SubmitAttemptSchema),
  asyncHandler(async (req, res) => {
    const attemptId = req.params.attemptId;
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("attempts")
      .select("id,user_id,quiz_id,status")
      .eq("id", attemptId)
      .maybeSingle();

    if (attemptError) throw attemptError;
    if (!attempt) throw new AppError("Attempt not found", 404);
    if (attempt.user_id !== req.user!.id) {
      throw new AppError("Forbidden", 403);
    }
    if (attempt.status !== "in_progress") {
      throw new AppError("Attempt is no longer in progress", 409);
    }

    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("questions")
      .select(
        "id,prompt,question_type,points,order_index,question_options(id,option_text,order_index,is_correct)",
      )
      .eq("quiz_id", attempt.quiz_id)
      .order("order_index", { ascending: true });

    if (questionsError) throw questionsError;

    const questionMap = new Map<string, QuestionWithOptions>(
      (questions ?? []).map((question: QuestionWithOptions) => [
        question.id,
        question,
      ]),
    );
    const submission: SubmitAttemptInput = req.body;
    const submittedQuestionIds = new Set(
      submission.answers.map((answer) => answer.question_id),
    );

    if (
      questionMap.size !== submittedQuestionIds.size ||
      [...questionMap.keys()].some(
        (questionId) => !submittedQuestionIds.has(questionId),
      )
    ) {
      throw new AppError("Every quiz question must be answered", 400);
    }

    let score = 0;
    let maxScore = 0;
    const answerResults = submission.answers.map((answer) => {
      const question = questionMap.get(answer.question_id);
      if (!question) {
        throw new AppError("Unknown question in submission", 400);
      }

      const options = question.question_options ?? [];
      const optionIds = new Set(options.map((option) => option.id));
      if (
        answer.selected_option_ids.some(
          (optionId) => !optionIds.has(optionId),
        )
      ) {
        throw new AppError(
          "Selected option does not belong to the question",
          400,
        );
      }

      if (
        question.question_type !== "multiple" &&
        answer.selected_option_ids.length !== 1
      ) {
        throw new AppError(
          "Single-choice questions require exactly one option",
          400,
        );
      }

      const selected = new Set(answer.selected_option_ids);
      const correct = new Set(
        options
          .filter((option) => option.is_correct)
          .map((option) => option.id),
      );
      const isCorrect =
        selected.size === correct.size &&
        [...selected].every((optionId) => correct.has(optionId));
      const awardedPoints = isCorrect ? question.points : 0;

      score += awardedPoints;
      maxScore += question.points;

      return {
        question_id: answer.question_id,
        prompt: question.prompt,
        question_type: question.question_type,
        points: question.points,
        selected_option_ids: answer.selected_option_ids,
        correct_option_ids: [...correct],
        is_correct: isCorrect,
        awarded_points: awardedPoints,
        options: options.map((option) => ({
          id: option.id,
          option_text: option.option_text,
          order_index: option.order_index,
        })),
      };
    });
    const answerRows = answerResults.map((answer) => ({
      attempt_id: attemptId,
      question_id: answer.question_id,
      selected_option_ids: answer.selected_option_ids,
      is_correct: answer.is_correct,
      awarded_points: answer.awarded_points,
    }));

    const submittedAt = new Date().toISOString();
    const { data: claimedAttempt, error: claimError } = await supabaseAdmin
      .from("attempts")
      .update({
        status: "submitted",
        score,
        max_score: maxScore,
        submitted_at: submittedAt,
      })
      .eq("id", attemptId)
      .eq("status", "in_progress")
      .select("id")
      .maybeSingle();

    if (claimError) throw claimError;
    if (!claimedAttempt) {
      throw new AppError("Attempt is no longer in progress", 409);
    }

    const { error: answersError } = await supabaseAdmin
      .from("attempt_answers")
      .insert(answerRows);

    if (answersError) {
      const { error: rollbackError } = await supabaseAdmin
        .from("attempts")
        .update({
          status: "in_progress",
          score: null,
          max_score: null,
          submitted_at: null,
        })
        .eq("id", attemptId)
        .eq("status", "submitted");
      if (rollbackError) {
        throw new AppError("Answer insert failed and rollback failed", 500, {
          answersError: answersError.message,
          rollbackError: rollbackError.message,
        });
      }
      throw answersError;
    }

    res.json({
      attemptId,
      quiz_id: attempt.quiz_id,
      status: "submitted",
      score,
      maxScore,
      submitted_at: submittedAt,
      answers: answerResults,
    });
  }),
);

attemptsRouter.get(
  "/attempts/:attemptId/result",
  authenticate,
  validateParams(AttemptParamsSchema),
  asyncHandler(async (req, res) => {
    const attemptId = req.params.attemptId;
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("attempts")
      .select("id,user_id,quiz_id,status,score,max_score,submitted_at")
      .eq("id", attemptId)
      .maybeSingle();

    if (attemptError) throw attemptError;
    if (!attempt) throw new AppError("Attempt not found", 404);
    if (attempt.user_id !== req.user!.id) {
      throw new AppError("Forbidden", 403);
    }
    if (attempt.status !== "submitted") {
      throw new AppError("Attempt has not been submitted", 409);
    }

    const { data: answers, error: answersError } = await supabaseAdmin
      .from("attempt_answers")
      .select("question_id,selected_option_ids,is_correct,awarded_points")
      .eq("attempt_id", attemptId);

    if (answersError) throw answersError;

    const answeredQuestionIds = (answers ?? []).map(
      (answer) => answer.question_id,
    );
    const { data: questions, error: questionsError } = answeredQuestionIds.length
      ? await supabaseAdmin
          .from("questions")
          .select(
            "id,prompt,question_type,points,order_index,question_options(id,option_text,order_index,is_correct)",
          )
          .eq("quiz_id", attempt.quiz_id)
          .in("id", answeredQuestionIds)
          .order("order_index", { ascending: true })
      : { data: [], error: null };

    if (questionsError) throw questionsError;

    const answerMap = new Map(
      (answers ?? []).map((answer) => [answer.question_id, answer]),
    );
    const resultAnswers = (questions ?? []).map((question) => {
        const answer = answerMap.get(question.id);
        if (!answer) {
          throw new AppError("Attempt answer record is missing", 500);
        }

        const options = question.question_options ?? [];
        return {
          question_id: question.id,
          prompt: question.prompt,
          question_type: question.question_type,
          points: question.points,
          awarded_points: answer.awarded_points,
          selected_option_ids: answer.selected_option_ids ?? [],
          correct_option_ids: options
            .filter((option) => option.is_correct)
            .map((option) => option.id),
          is_correct: answer.is_correct,
          options: options.map((option) => ({
            id: option.id,
            option_text: option.option_text,
            order_index: option.order_index,
          })),
        };
      });

    res.json({
      attemptId,
      quiz_id: attempt.quiz_id,
      status: "submitted",
      score: attempt.score,
      maxScore: attempt.max_score,
      submitted_at: attempt.submitted_at,
      answers: resultAnswers,
    });
  }),
);
