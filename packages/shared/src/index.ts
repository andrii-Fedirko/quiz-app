import { z } from "zod";

export const CreateQuizSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(""),
  time_limit_sec: z.number().int().positive().max(86400),
  is_published: z.boolean().default(false),
});

export const UpdateQuizSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    time_limit_sec: z.number().int().positive().max(86400).optional(),
    is_published: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one quiz field must be provided",
  });

const QuestionOptionSchema = z.object({
  option_text: z.string().trim().min(1).max(500),
  is_correct: z.boolean(),
  order_index: z.number().int().nonnegative(),
});

export const AddQuestionSchema = z
  .object({
    prompt: z.string().trim().min(1).max(2000),
    question_type: z.enum(["single", "multiple", "boolean"]),
    points: z.number().int().positive().max(1000),
    order_index: z.number().int().nonnegative(),
    options: z.array(QuestionOptionSchema).min(2).max(10),
  })
  .superRefine((question, context) => {
    const correctCount = question.options.filter(
      (option) => option.is_correct,
    ).length;

    if (correctCount === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one option must be correct",
        path: ["options"],
      });
    }

    if (
      (question.question_type === "single" ||
        question.question_type === "boolean") &&
      correctCount !== 1
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Single-choice questions require exactly one correct option",
        path: ["options"],
      });
    }

    if (question.question_type === "boolean" && question.options.length !== 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Boolean questions require exactly two options",
        path: ["options"],
      });
    }
  });

export const StartAttemptSchema = z.object({}).strict();

export const SubmitAttemptSchema = z
  .object({
    answers: z
      .array(
        z.object({
          question_id: z.string().uuid(),
          selected_option_ids: z.array(z.string().uuid()).max(10),
        }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((submission, context) => {
    const questionIds = submission.answers.map((answer) => answer.question_id);
    if (new Set(questionIds).size !== questionIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A question can only appear once",
        path: ["answers"],
      });
    }

    for (const [index, answer] of submission.answers.entries()) {
      if (
        new Set(answer.selected_option_ids).size !==
        answer.selected_option_ids.length
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Selected option IDs must be unique",
          path: ["answers", index, "selected_option_ids"],
        });
      }
    }
  });

export const QuizSummarySchema = z.object({
  id: z.string().uuid(),
  author_id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  time_limit_sec: z.number().int(),
  is_published: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const PublicQuestionOptionSchema = z.object({
  id: z.string().uuid(),
  option_text: z.string(),
  order_index: z.number().int(),
});

export const PublicQuestionSchema = z.object({
  id: z.string().uuid(),
  prompt: z.string(),
  question_type: z.enum(["single", "multiple", "boolean"]),
  points: z.number().int(),
  order_index: z.number().int(),
  question_options: z.array(PublicQuestionOptionSchema),
});

export const QuizDetailSchema = QuizSummarySchema.extend({
  questions: z.array(PublicQuestionSchema),
});

export const AttemptQuestionSchema = z.object({
  id: z.string().uuid(),
  prompt: z.string(),
  question_type: z.enum(["single", "multiple", "boolean"]),
  points: z.number().int(),
  order_index: z.number().int(),
  options: z.array(PublicQuestionOptionSchema),
});

export const AttemptStartResponseSchema = z.object({
  attemptId: z.string().uuid(),
  started_at: z.string(),
  time_limit_sec: z.number().int(),
  questions: z.array(AttemptQuestionSchema),
});

export const AttemptAnswerResultSchema = z.object({
  question_id: z.string().uuid(),
  prompt: z.string(),
  question_type: z.enum(["single", "multiple", "boolean"]),
  points: z.number().int(),
  awarded_points: z.number().int(),
  selected_option_ids: z.array(z.string().uuid()),
  correct_option_ids: z.array(z.string().uuid()),
  is_correct: z.boolean(),
  options: z.array(PublicQuestionOptionSchema),
});

export const AttemptResultSchema = z.object({
  attemptId: z.string().uuid(),
  quiz_id: z.string().uuid(),
  status: z.literal("submitted"),
  score: z.number().int(),
  maxScore: z.number().int(),
  submitted_at: z.string(),
  answers: z.array(AttemptAnswerResultSchema),
});

export const LeaderboardEntrySchema = z.object({
  display_name: z.string(),
  score: z.number().int(),
  max_score: z.number().int(),
  submitted_at: z.string(),
});

export const UserAttemptSchema = z.object({
  id: z.string().uuid(),
  quiz_id: z.string().uuid(),
  status: z.enum(["in_progress", "submitted", "expired"]),
  started_at: z.string(),
  submitted_at: z.string().nullable(),
  score: z.number().int().nullable(),
  max_score: z.number().int().nullable(),
  quizzes: z
    .object({ title: z.string() })
    .nullable(),
});

export type CreateQuizInput = z.infer<typeof CreateQuizSchema>;
export type UpdateQuizInput = z.infer<typeof UpdateQuizSchema>;
export type AddQuestionInput = z.infer<typeof AddQuestionSchema>;
export type StartAttemptInput = z.infer<typeof StartAttemptSchema>;
export type SubmitAttemptInput = z.infer<typeof SubmitAttemptSchema>;
export type QuizSummary = z.infer<typeof QuizSummarySchema>;
export type QuizDetail = z.infer<typeof QuizDetailSchema>;
export type AttemptQuestion = z.infer<typeof AttemptQuestionSchema>;
export type AttemptStartResponse = z.infer<typeof AttemptStartResponseSchema>;
export type AttemptResult = z.infer<typeof AttemptResultSchema>;
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;
export type UserAttempt = z.infer<typeof UserAttemptSchema>;
