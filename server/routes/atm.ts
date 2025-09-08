import express from "express"
import {
  createATM,
  getAllATMs,
  getATMById,
  updateATM,
  deleteATM,
  getATMsByBranch,
  searchNearbyATMs,
  getATMStats,
} from "../controllers/atmController"
import { authenticateToken } from "../middleware/authMiddleware"

const router = express.Router()

// All ATM routes require authentication
router.use(authenticateToken)

router.post("/", createATM)
router.get("/", getAllATMs)
router.get("/stats", getATMStats)
router.get("/nearby", searchNearbyATMs)
router.get("/branch/:branchId", getATMsByBranch)
router.get("/:id", getATMById)
router.put("/:id", updateATM)
router.delete("/:id", deleteATM)

export default router
