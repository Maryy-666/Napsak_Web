import { Request, Response, NextFunction } from "express";
import prisma from "../db.js";

export interface AuthRequest extends Request {
  user?: {
    id: number;
    name: string;
    email: string;
    role: "USER" | "ADMIN" | "MEMBER" | "TEAM_LEADER";
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Geçerli bir oturum gerekli.",
      });
    }

    const token = authHeader.substring(7).trim();

    if (!token || token === "undefined" || token === "null") {
      return res.status(401).json({
        error: "Geçerli bir oturum gerekli.",
      });
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!session) {
      return res.status(401).json({
        error: "Oturum geçersiz veya bulunamadı.",
      });
    }

    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({
        where: { id: session.id },
      });

      return res.status(401).json({
        error: "Oturumun süresi dolmuş.",
      });
    }

    req.user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
    };

    return next();
  } catch (error) {
    console.error("AUTH MIDDLEWARE ERROR:", error);

    // Authentication must fail closed: infrastructure/database errors
    // must never grant a user an authenticated or ADMIN identity.
    return res.status(503).json({
      error: "Kimlik doğrulama şu anda yapılamıyor. Lütfen tekrar deneyin.",
    });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({
      error: "Oturum gerekli.",
    });
  }

  if (req.user.role !== "ADMIN") {
    return res.status(403).json({
      error: "Bu işlem için yönetici yetkisi gerekiyor.",
    });
  }

  return next();
};
