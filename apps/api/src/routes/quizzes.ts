import { Router } from "express";
import {
  AddQuestionSchema,
  CreateQuizSchema,
  UpdateQuizSchema,
  type AddQuestionInput,
} from "@quiz/shared";
import { z } from "zod";
import { AppError } from "../middleware/error";
import { authenticate, optionalAuthenticate } from "../middleware/auth";
import { asyncHandler } from "../middleware/async";
import { validateBody, validateParams } from "../middleware/validate";
import { supabaseAdmin } from "../lib/supabase";

export const quizzesRouter = Router();

const ParamsSchema = z.object({ id: z.string().uuid() });

quizzesRouter.get(
  "/",
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    let query = supabaseAdmin
      .from("quizzes")
      .select("*")
      .order("created_at", { ascending: false });

    query = req.user
      ? query.or(`is_published.eq.true,author_id.eq.${req.user.id}`)
      : query.eq("is_published", true);

    const { data, error } = await query;
    if (error) throw error;
    res.json(data ?? []);
  }),
);

quizzesRouter.get(
  "/:id",
  validateParams(ParamsSchema),
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const quizId = req.params.id;
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("*")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz) throw new AppError("Quiz not found", 404);

    const isOwner = req.user?.id === quiz.author_id;
    if (!quiz.is_published && !isOwner) {
      throw new AppError("Quiz not found", 404);
    }

    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("questions")
      .select(
        "id,prompt,question_type,points,order_index,question_options(id,option_text,order_index)",
      )
      .eq("quiz_id", quizId)
      .order("order_index", { ascending: true });

    if (questionsError) throw questionsError;

    const safeQuestions = (questions ?? []).map((question) => ({
      ...question,
      question_options: (question.question_options ?? [])
        .map((option: {
          id: string;
          option_text: string;
          order_index: number;
        }) => ({
          id: option.id,
          option_text: option.option_text,
          order_index: option.order_index,
        }))
        .sort(
          (left, right) =>
            (left.order_index ?? 0) - (right.order_index ?? 0),
        ),
    }));

    res.json({ ...quiz, questions: safeQuestions });
  }),
);

quizzesRouter.post(
  "/",
  authenticate,
  validateBody(CreateQuizSchema),
  asyncHandler(async (req, res) => {
    const { data, error } = await supabaseAdmin
      .from("quizzes")
      .insert({
        ...req.body,
        author_id: req.user!.id,
      })
      .select("*")
      .single();

    if (error) throw error;
    res.status(201).json(data);
  }),
);

quizzesRouter.patch(
  "/:id",
  authenticate,
  validateParams(ParamsSchema),
  validateBody(UpdateQuizSchema),
  asyncHandler(async (req, res) => {
    const quizId = req.params.id;
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("author_id")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz) throw new AppError("Quiz not found", 404);
    if (quiz.author_id !== req.user!.id) {
      throw new AppError("Forbidden", 403);
    }

    const { data, error } = await supabaseAdmin
      .from("quizzes")
      .update(req.body)
      .eq("id", quizId)
      .select("*")
      .single();

    if (error) throw error;
    res.json(data);
  }),
);

quizzesRouter.delete(
  "/:id",
  authenticate,
  validateParams(ParamsSchema),
  asyncHandler(async (req, res) => {
    const quizId = req.params.id;
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("author_id")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz) throw new AppError("Quiz not found", 404);
    if (quiz.author_id !== req.user!.id) {
      throw new AppError("Forbidden", 403);
    }

    const { error } = await supabaseAdmin
      .from("quizzes")
      .delete()
      .eq("id", quizId);

    if (error) throw error;
    res.status(204).send();
  }),
);

quizzesRouter.post(
  "/:id/questions",
  authenticate,
  validateParams(ParamsSchema),
  validateBody(AddQuestionSchema),
  asyncHandler(async (req, res) => {
    const quizId = req.params.id;
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("author_id")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz) throw new AppError("Quiz not found", 404);
    if (quiz.author_id !== req.user!.id) {
      throw new AppError("Forbidden", 403);
    }

    const questionInput: AddQuestionInput = req.body;
    const { prompt, question_type, points, order_index, options } =
      questionInput;
    const { data: question, error: questionError } = await supabaseAdmin
      .from("questions")
      .insert({
        quiz_id: quizId,
        prompt,
        question_type,
        points,
        order_index,
      })
      .select("id")
      .single();

    if (questionError) throw questionError;

    const { error: optionsError } = await supabaseAdmin
      .from("question_options")
      .insert(
        options.map((option) => ({
          question_id: question.id,
          option_text: option.option_text,
          is_correct: option.is_correct,
          order_index: option.order_index,
        })),
      );

    if (optionsError) {
      const { error: cleanupError } = await supabaseAdmin
        .from("questions")
        .delete()
        .eq("id", question.id);
      if (cleanupError) {
        throw new AppError("Question options failed and cleanup failed", 500, {
          optionsError: optionsError.message,
          cleanupError: cleanupError.message,
        });
      }
      throw optionsError;
    }

    res.status(201).json({ id: question.id });
  }),
);
