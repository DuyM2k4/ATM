import express from "express"
import {
  createBranch,
  getAllBranches,
  getBranchById,
  updateBranch,
  deleteBranch,
  getBranchesByBank,
} from "../controllers/branchController"
import { authenticateToken } from "../middleware/authMiddleware"

const router = express.Router()

// All branch routes require authentication
router.use(authenticateToken)

router.post("/", createBranch)
router.get("/", getAllBranches)
router.get("/bank/:bankId", getBranchesByBank)
router.get("/:id", getBranchById)
router.put("/:id", updateBranch)
router.delete("/:id", deleteBranch)

export default router
