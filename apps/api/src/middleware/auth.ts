import type { NextFunction, Request, Response } from "express";
import { AppError } from "./error";
import { supabaseAdmin } from "../lib/supabase";

async function getUserFromHeader(req: Request): Promise<{
  id: string;
  email?: string;
}> {
  const authorization = req.headers.authorization;
  const bearerMatch = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) {
    throw new AppError("Authentication required", 401);
  }

  const token = bearerMatch[1].trim();
  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error) {
    const statusCode =
      error.name === "AuthRetryableFetchError" ? 503 : 401;
    throw new AppError(
      "Could not validate access token",
      statusCode,
      process.env.NODE_ENV === "production"
        ? undefined
        : getSafeAuthFailure(error),
    );
  }
  if (!data.user) {
    throw new AppError(
      "Invalid or expired access token",
      401,
      process.env.NODE_ENV === "production"
        ? undefined
        : { reason: "Supabase Auth returned no user for this token." },
    );
  }

  return {
    id: data.user.id,
    email: data.user.email,
  };
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    req.user = await getUserFromHeader(req);
    next();
  } catch (error) {
    next(error);
  }
}

function getSafeAuthFailure(error: {
  message: string;
  name: string;
  status?: number;
  code?: string;
}) {
  const message = error.message.toLowerCase();
  let reason = "Supabase Auth rejected the access token.";

  if (message.includes("api key") || message.includes("apikey")) {
    reason =
      "Supabase rejected the API key. Check SUPABASE_SERVICE_ROLE_KEY in apps/api/.env.";
  } else if (error.name === "AuthRetryableFetchError") {
    reason = "Could not reach Supabase Auth to validate the access token.";
  } else if (message.includes("expired")) {
    reason = "The access token has expired.";
  } else if (message.includes("jwt") || message.includes("token")) {
    reason = "Supabase rejected the access token as invalid.";
  }

  const safeCode =
    error.code && /^[A-Za-z0-9_-]{1,60}$/.test(error.code)
      ? error.code
      : undefined;

  return {
    reason,
    status: Number.isInteger(error.status) ? error.status : undefined,
    code: safeCode,
  };
}

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.headers.authorization) {
    next();
    return;
  }

  try {
    req.user = await getUserFromHeader(req);
    next();
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) {
      req.user = undefined;
      next();
      return;
    }
    next(error);
  }
}
