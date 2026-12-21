import type { NextFunction, Request, Response } from "express";
import { AppError } from "./error";
import { supabaseAdmin } from "../lib/supabase";

async function getUserFromHeader(req: Request): Promise<{
  id: string;
  email?: string;
}> {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    throw new AppError("Authentication required", 401);
  }

  const token = authorization.slice("Bearer ".length).trim();
  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    throw new AppError("Invalid or expired access token", 401);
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
    next(error);
  }
}
