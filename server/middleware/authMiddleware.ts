import type { Request, Response, NextFunction } from "express"
import jwt, { type JwtPayload } from "jsonwebtoken"

export const checkAuthForFrontend = (req: Request, res: Response, next: NextFunction) => {
  // Kiểm tra token từ cookie, header Authorization, hoặc query parameter
  const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "") || (req.query.token as string)

  if (!token) {
    // Nếu không có token, cho phép truy cập trang login/register
    if (req.path === '/login' || req.path === '/register' || req.path === '/') {
      return next()
    }
    // Redirect về trang login nếu không có token
    return res.redirect("/login")
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret") as JwtPayload
    if (typeof decoded !== "object" || !decoded.userId) {
      return res.redirect("/login")
    }

    req.userId = decoded.userId
    next()
  } catch (error) {
    // Token không hợp lệ, redirect về login
    return res.redirect("/login")
  }
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"]
  const token = authHeader && authHeader.split(" ")[1]

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token is required",
    })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret") as JwtPayload
    if (typeof decoded !== "object" || !decoded.userId) {
      return res.status(403).json({
        success: false,
        message: "Invalid token",
      })
    }

    req.userId = decoded.userId
    next()
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired token",
    })
  }
}
