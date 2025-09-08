import express from "express"
import mongoose from "mongoose"
import dotenv from "dotenv"
import cors from "cors"
import path from "path"
import cookieParser from "cookie-parser"
import authRoutes from "./routes/auth"
import bankRoutes from "./routes/bank"
import branchRoutes from "./routes/branch"
import atmRoutes from "./routes/atm"
import { MONGO_URI } from "./constants/db"
import logger from "./utils/logger"
import { checkAuthForFrontend } from "./middleware/authMiddleware"

// Load biến môi trường từ file .env
dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

// Cấu hình middleware
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

// Serve static files from public directory
app.use(express.static(path.join(__dirname, "../public")))

// Route để serve HTML pages (không cần auth)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/login.html"))
})

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/login.html"))
})

app.get("/register", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/register.html"))
})

// Cấu hình route API
app.use("/auth", authRoutes)
app.use("/api/banks", bankRoutes)
app.use("/api/branches", branchRoutes)
app.use("/api/atms", atmRoutes)

// Route cần auth
app.get("/dashboard", checkAuthForFrontend, (req, res) => {
  res.sendFile(path.join(__dirname, "../public/dashboard.html"))
})

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server đang hoạt động bình thường",
    timestamp: new Date().toISOString(),
  })
})

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error("Unhandled error:", err)
  res.status(500).json({
    success: false,
    message: "Lỗi server nội bộ",
  })
})

// Kết nối MongoDB và khởi động server
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    logger.info("Kết nối MongoDB thành công")
    app.listen(PORT, async () => {
      logger.info(`Server đang chạy tại http://localhost:${PORT}`)
    })
  })
  .catch((err) => {
    logger.error("Lỗi kết nối MongoDB: " + err)
  })
