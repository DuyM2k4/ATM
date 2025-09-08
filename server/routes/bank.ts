import express from "express"
import {
  createBank,
  getAllBanks,
  getBankById,
  updateBank,
  deleteBank,
  searchBanksByLocation,
} from "../controllers/bankController"
import { authenticateToken } from "../middleware/authMiddleware"

const router = express.Router()

// All bank routes require authentication
router.use(authenticateToken)

router.post("/", createBank)
router.get("/", getAllBanks)
router.get("/search", searchBanksByLocation)
router.get("/:id", getBankById)
router.put("/:id", updateBank)
router.delete("/:id", deleteBank)

export default router
