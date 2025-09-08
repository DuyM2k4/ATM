import type { Request, Response } from "express"

// Extend Request interface to include userId
declare module "express-serve-static-core" {
  interface Request {
    userId?: string
  }
}
import User from "../models/User"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import logger from "../utils/logger"
import { validateAuthFields } from "../utils/authUtils"
import { ResponseInf, responseMessage } from "../utils/response"
import { validateEmail, validatePassword, sanitizeString } from "../utils/validation"

// Register a new user
export const signup = async (req: Request, res: Response) => {
  try {
    const { name, email, password, confirmPassword } = req.body

    // Check required fields
    if (!name || !email || !password || !confirmPassword) {
      logger.warn("Đăng ký thất bại: Thiếu trường bắt buộc")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    // Sanitize inputs
    const sanitizedName = sanitizeString(name)
    const sanitizedEmail = email.toLowerCase().trim()

    // Enhanced validation
    if (!validateEmail(sanitizedEmail)) {
      logger.warn("Đăng ký thất bại: Email không hợp lệ")
      return ResponseInf.failed(res, 400, "Email không hợp lệ")
    }

    const passwordValidation = validatePassword(password)
    if (!passwordValidation.isValid) {
      logger.warn("Đăng ký thất bại: " + passwordValidation.errors.join(", "))
      return ResponseInf.failed(res, 400, passwordValidation.errors.join(", "))
    }

    if (password !== confirmPassword) {
      logger.warn("Đăng ký thất bại: Mật khẩu xác nhận không khớp")
      return ResponseInf.failed(res, 400, "Mật khẩu xác nhận không khớp")
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email: sanitizedEmail })
    if (existingUser) {
      logger.warn("Đăng ký thất bại: Email đã tồn tại")
      return ResponseInf.failed(res, 409, responseMessage.AUTH.EXISTED_EMAIL)
    }

    // Hash the password with higher salt rounds for better security
    const hashedPassword = await bcrypt.hash(password, 12)

    // Create new user
    const user = new User({
      name: sanitizedName,
      email: sanitizedEmail,
      password: hashedPassword,
    })
    await user.save()

    logger.info(`Đăng ký thành công cho email: ${sanitizedEmail}`)
    return ResponseInf.success(res, 201, responseMessage.AUTH.CREATED)
  } catch (error: any) {
    logger.error("Lỗi đăng ký: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// User login
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body

    // Check required fields
    if (!email || !password) {
      logger.warn("Đăng nhập thất bại: Thiếu email hoặc mật khẩu")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    const sanitizedEmail = email.toLowerCase().trim()

    // Validate email format
    if (!validateEmail(sanitizedEmail)) {
      logger.warn("Đăng nhập thất bại: Email không hợp lệ")
      return ResponseInf.failed(res, 400, "Email không hợp lệ")
    }

    // Find user and check password
    const user = await User.findOne({ email: sanitizedEmail }).select("+password")
    if (!user) {
      logger.warn("Đăng nhập thất bại: Email không tồn tại")
      return ResponseInf.failed(res, 401, responseMessage.AUTH.INVALID_CREDENTIALS)
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      logger.warn("Đăng nhập thất bại: Mật khẩu không đúng")
      return ResponseInf.failed(res, 401, responseMessage.AUTH.INVALID_CREDENTIALS)
    }

    // Generate JWT token with shorter expiry for better security
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET || "secret",
      { expiresIn: "24h" }, // Reduced from 7d to 24h
    )

    logger.info(`Đăng nhập thành công cho email: ${sanitizedEmail}`)

    return ResponseInf.success(res, 200, responseMessage.AUTH.LOGIN_SUCCESS, {
      name: user.name,
      email: user.email,
      user_ID: user._id,
      token,
    })
  } catch (error: any) {
    logger.error("Lỗi đăng nhập: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Change user password
export const changePassword = async (req: Request, res: Response) => {
  try {
    // Get userId from verifyToken middleware
    const userId = req.userId
    const { newPassword, confirmPassword } = req.body

    // Check required fields
    if (!userId || !newPassword || !confirmPassword) {
      logger.warn("Đổi mật khẩu thất bại: Thiếu trường bắt buộc")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    // Validate new password
    const validateResult = await validateAuthFields({ userId, password: newPassword, confirmPassword })
    if (!validateResult.success) {
      logger.warn("Đổi mật khẩu thất bại: " + validateResult.message)
      return ResponseInf.failed(res, 400, validateResult.message)
    }

    // Check if user exists
    else if (!validateResult.user) {
      logger.warn("Đổi mật khẩu thất bại: Không tìm thấy user")

      return ResponseInf.failed(res, 404, responseMessage.AUTH.USER_NOT_FOUND)
    }

    // Assign user
    const user = validateResult.user

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)
    user.password = hashedPassword
    await user.save()

    logger.info(`Đổi mật khẩu thành công cho user: ${userId}`)

    return ResponseInf.success(res, 200, responseMessage.AUTH.PASSWORD_CHANGED)
  } catch (error: any) {
    logger.error("Lỗi đổi mật khẩu: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}
