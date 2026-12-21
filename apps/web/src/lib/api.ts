import type {
  AddQuestionInput,
  AttemptResult,
  AttemptStartResponse,
  CreateQuizInput,
  LeaderboardEntry,
  QuizDetail,
  QuizSummary,
  SubmitAttemptInput,
  UpdateQuizInput,
  UserAttempt,
} from "@quiz/shared";
import { supabase } from "./supabase";

const configuredApiUrl = import.meta.env.VITE_API_URL ?? "";
const apiOrigin = configuredApiUrl.replace(/\/+$/, "").replace(/\/api$/i, "");
const apiBaseUrl = `${apiOrigin}/api`;

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (data.session?.access_token) {
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const jsonBody = (body: unknown): Pick<RequestInit, "body" | "method"> => ({
  method: "POST",
  body: JSON.stringify(body),
});

export const api = {
  listQuizzes: () =>
    request<QuizSummary[]>("/quizzes"),

  getQuiz: (id: string) =>
    request<QuizDetail>(`/quizzes/${id}`),

  createQuiz: (input: CreateQuizInput) =>
    request<QuizSummary>("/quizzes", jsonBody(input)),

  updateQuiz: (id: string, input: UpdateQuizInput) =>
    request<QuizSummary>(`/quizzes/${id}`, {
      ...jsonBody(input),
      method: "PATCH",
    }),

  addQuestion: (id: string, input: AddQuestionInput) =>
    request<{ id: string }>(
      `/quizzes/${id}/questions`,
      jsonBody(input),
    ),

  deleteQuiz: (id: string) =>
    request<void>(`/quizzes/${id}`, { method: "DELETE" }),

  startAttempt: (quizId: string) =>
    request<AttemptStartResponse>(
      `/quizzes/${quizId}/attempts/start`,
      jsonBody({}),
    ),

  submitAttempt: (attemptId: string, input: SubmitAttemptInput) =>
    request<AttemptResult>(
      `/attempts/${attemptId}/submit`,
      jsonBody(input),
    ),

  getAttemptResult: (attemptId: string) =>
    request<AttemptResult>(`/attempts/${attemptId}/result`),

  getLeaderboard: (quizId: string) =>
    request<LeaderboardEntry[]>(`/quizzes/${quizId}/leaderboard`),

  getMyAttempts: () =>
    request<UserAttempt[]>("/users/me/attempts"),
};
