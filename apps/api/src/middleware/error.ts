import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: error.flatten(),
    });
    return;
  }

  if (error instanceof AppError) {
    const response: { error: string; details?: unknown } = {
      error: error.message,
    };
    if (process.env.NODE_ENV !== "production" && error.details !== undefined) {
      response.details = error.details;
    }
    res.status(error.statusCode).json(response);
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Internal server error" });
}
