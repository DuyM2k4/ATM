// Security middleware
import type { Request, Response, NextFunction } from "express"
import helmet from "helmet"
import mongoSanitize from "express-mongo-sanitize"
import xss from "xss"

// Helmet configuration for security headers
export const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
})

// MongoDB injection prevention
export const mongoSanitizer = mongoSanitize({
  replaceWith: "_",
})

// XSS protection middleware
export const xssProtection = (req: Request, res: Response, next: NextFunction) => {
  if (req.body) {
    for (const key in req.body) {
      if (typeof req.body[key] === "string") {
        req.body[key] = xss(req.body[key])
      }
    }
  }
  next()
}

// Request size limiter
export const requestSizeLimiter = (req: Request, res: Response, next: NextFunction) => {
  const contentLength = req.get("content-length")
  if (contentLength && Number.parseInt(contentLength) > 10 * 1024 * 1024) {
    // 10MB limit
    return res.status(413).json({
      success: false,
      message: "Dữ liệu yêu cầu quá lớn",
    })
  }
  next()
}
