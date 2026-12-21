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
          selected_option_ids: z.array(z.string().uuid()).min(1).max(10),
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

export type CreateQuizInput = z.infer<typeof CreateQuizSchema>;
export type UpdateQuizInput = z.infer<typeof UpdateQuizSchema>;
export type AddQuestionInput = z.infer<typeof AddQuestionSchema>;
export type StartAttemptInput = z.infer<typeof StartAttemptSchema>;
export type SubmitAttemptInput = z.infer<typeof SubmitAttemptSchema>;
