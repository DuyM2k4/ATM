import express from "express"
import { signup, login, changePassword } from "../controllers/authController"
import { authenticateToken } from "../middleware/authMiddleware"

const router = express.Router()

// Public routes
router.post("/signup", signup)
router.post("/login", login)

// Protected routes
router.put("/change-password", authenticateToken, changePassword)

export default router
