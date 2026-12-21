import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/error";
import { attemptsRouter } from "./routes/attempts";
import { leaderboardRouter } from "./routes/leaderboard";
import { quizzesRouter } from "./routes/quizzes";
import { usersRouter } from "./routes/users";

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin:
      env.CORS_ORIGIN === "*"
        ? "*"
        : env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
  }),
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/quizzes", quizzesRouter);
app.use("/api", attemptsRouter);
app.use("/api", leaderboardRouter);
app.use("/api/users", usersRouter);

app.use(errorHandler);
