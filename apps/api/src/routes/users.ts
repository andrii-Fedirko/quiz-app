import { Router } from "express";
import { authenticate } from "../middleware/auth";
import { asyncHandler } from "../middleware/async";
import { supabaseAdmin } from "../lib/supabase";

export const usersRouter = Router();

usersRouter.get(
  "/me/attempts",
  authenticate,
  asyncHandler(async (req, res) => {
    const { data, error } = await supabaseAdmin
      .from("attempts")
      .select(
        "id,quiz_id,status,started_at,submitted_at,score,max_score,quizzes(title)",
      )
      .eq("user_id", req.user!.id)
      .order("started_at", { ascending: false });

    if (error) throw error;
    res.json(data ?? []);
  }),
);
