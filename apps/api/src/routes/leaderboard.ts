import { Router } from "express";
import { z } from "zod";
import { AppError } from "../middleware/error";
import { asyncHandler } from "../middleware/async";
import { validateParams } from "../middleware/validate";
import { supabaseAdmin } from "../lib/supabase";

export const leaderboardRouter = Router();

const ParamsSchema = z.object({ id: z.string().uuid() });

leaderboardRouter.get(
  "/quizzes/:id/leaderboard",
  validateParams(ParamsSchema),
  asyncHandler(async (req, res) => {
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("id")
      .eq("id", req.params.id)
      .maybeSingle();

    if (quizError) throw quizError;
    if (!quiz) throw new AppError("Quiz not found", 404);

    const { data, error } = await supabaseAdmin
      .from("attempts")
      .select(
        "score,max_score,submitted_at,profiles(display_name)",
      )
      .eq("quiz_id", req.params.id)
      .eq("status", "submitted")
      .order("score", { ascending: false })
      .order("submitted_at", { ascending: false })
      .limit(20);

    if (error) throw error;

    res.json(
      (data ?? []).map((attempt) => ({
        display_name: attempt.profiles?.[0]?.display_name ?? "Unknown",
        score: attempt.score,
        max_score: attempt.max_score,
        submitted_at: attempt.submitted_at,
      })),
    );
  }),
);
