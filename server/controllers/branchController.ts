// controllers/branchController.ts
import type { Request, Response } from "express"
import mongoose, { type FilterQuery } from "mongoose"
import ChiNhanh, { type IBranch } from "../models/Branch"
import NganHang from "../models/Bank"
import logger from "../utils/logger"
import { ResponseInf, responseMessage } from "../utils/response"

// Helpers
const toInt = (v: any, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : def
}

const isObjectId = (v: any) => mongoose.Types.ObjectId.isValid(String(v))

const pickBranchBody = (body: Partial<IBranch>) => {
  // Whitelist các field hợp lệ theo model Branch
  const { TenCN, DiaChi, Sdt, HinhAnh, KinhDo, ViDo, MaNH, Ngay } = body as any
  const data: Partial<IBranch> = {}

  if (typeof TenCN === "string") data.TenCN = TenCN
  if (typeof DiaChi === "string") data.DiaChi = DiaChi
  if (typeof Sdt === "string") data.Sdt = Sdt
  if (typeof HinhAnh === "string" || HinhAnh === null) data.HinhAnh = HinhAnh
  if (KinhDo === null || typeof KinhDo === "number") data.KinhDo = KinhDo
  if (ViDo === null || typeof ViDo === "number") data.ViDo = ViDo
  if (MaNH && isObjectId(MaNH)) (data as any).MaNH = MaNH
  if (Ngay instanceof Date || typeof Ngay === "string" || typeof Ngay === "number") data.Ngay = new Date(Ngay as any)

  return data
}

// Tạo chi nhánh mới
export const createBranch = async (req: Request, res: Response) => {
  try {
    const data = pickBranchBody(req.body as Partial<IBranch>)
    const { TenCN, DiaChi, Sdt, MaNH } = data

    if (!TenCN || !DiaChi || !Sdt || !MaNH) {
      logger.warn("Tạo chi nhánh thất bại: Thiếu trường bắt buộc")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    // Kiểm tra ngân hàng tồn tại (bổ sung trước khi save để trả lỗi đẹp)
    const bank = await NganHang.findById(MaNH)
    if (!bank) {
      logger.warn(`Tạo chi nhánh thất bại: Ngân hàng với ID ${MaNH} không tồn tại`)
      return ResponseInf.failed(res, 404, "Ngân hàng không tồn tại")
    }

    const branch = new ChiNhanh({
      ...data,
      Ngay: data.Ngay ?? new Date(),
    })

    await branch.save()

    logger.info(`Tạo chi nhánh thành công: ${branch._id} - ${branch.TenCN}`)
    return ResponseInf.success(res, 201, "Tạo chi nhánh thành công", branch)
  } catch (error: any) {
    logger.error("Lỗi tạo chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách tất cả chi nhánh (có search, phân trang)
export const getAllBranches = async (req: Request, res: Response) => {
  try {
    const page = toInt(req.query.page, 1)
    const limit = Math.min(toInt(req.query.limit, 10), 100)
    const skip = (page - 1) * limit

    const search = typeof req.query.search === "string" ? req.query.search.trim() : ""
    const MaNH = req.query.MaNH && isObjectId(req.query.MaNH) ? String(req.query.MaNH) : undefined

    const query: FilterQuery<IBranch> = {}
    if (MaNH) (query as any).MaNH = new mongoose.Types.ObjectId(MaNH)

    // Ưu tiên $text nếu đã có text index (theo model)
    if (search) {
      query.$or = [{ TenCN: { $regex: search, $options: "i" } }, { DiaChi: { $regex: search, $options: "i" } }]
    }

    const cursor = ChiNhanh.find(query).populate("MaNH", "TenNH").sort({ createdAt: -1 }).skip(skip).limit(limit)

    const [branches, total] = await Promise.all([cursor.exec(), ChiNhanh.countDocuments(query)])

    logger.info(`Lấy danh sách chi nhánh thành công: ${branches.length} chi nhánh`)
    return ResponseInf.success(res, 200, "Lấy danh sách chi nhánh thành công", {
      branches,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy thông tin chi nhánh theo ID
export const getBranchById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    if (!isObjectId(id)) {
      return ResponseInf.failed(res, 400, "ID không hợp lệ")
    }

    const branch = await ChiNhanh.findById(id).populate("MaNH", "TenNH")
    if (!branch) {
      logger.warn(`Không tìm thấy chi nhánh với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy chi nhánh")
    }

    logger.info(`Lấy thông tin chi nhánh thành công: ${id}`)
    return ResponseInf.success(res, 200, "Lấy thông tin chi nhánh thành công", branch)
  } catch (error: any) {
    logger.error("Lỗi lấy thông tin chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Cập nhật thông tin chi nhánh
export const updateBranch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    if (!isObjectId(id)) {
      return ResponseInf.failed(res, 400, "ID không hợp lệ")
    }

    const updateData = pickBranchBody(req.body as Partial<IBranch>)

    if (updateData.MaNH) {
      const bank = await NganHang.findById(updateData.MaNH)
      if (!bank) {
        logger.warn(`Cập nhật chi nhánh thất bại: Ngân hàng với ID ${updateData.MaNH} không tồn tại`)
        return ResponseInf.failed(res, 404, "Ngân hàng không tồn tại")
      }
    }

    const branch = await ChiNhanh.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).populate(
      "MaNH",
      "TenNH",
    )

    if (!branch) {
      logger.warn(`Không tìm thấy chi nhánh với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy chi nhánh")
    }

    logger.info(`Cập nhật chi nhánh thành công: ${id}`)
    return ResponseInf.success(res, 200, "Cập nhật chi nhánh thành công", branch)
  } catch (error: any) {
    logger.error("Lỗi cập nhật chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Xóa chi nhánh
export const deleteBranch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    if (!isObjectId(id)) {
      return ResponseInf.failed(res, 400, "ID không hợp lệ")
    }

    const branch = await ChiNhanh.findByIdAndDelete(id)
    if (!branch) {
      logger.warn(`Không tìm thấy chi nhánh với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy chi nhánh")
    }

    logger.info(`Xóa chi nhánh thành công: ${id}`)
    return ResponseInf.success(res, 200, "Xóa chi nhánh thành công")
  } catch (error: any) {
    logger.error("Lỗi xóa chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách chi nhánh theo ngân hàng
export const getBranchesByBank = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    if (!isObjectId(id)) {
      return ResponseInf.failed(res, 400, "ID ngân hàng không hợp lệ")
    }

    const page = toInt(req.query.page, 1)
    const limit = Math.min(toInt(req.query.limit, 10), 100)
    const skip = (page - 1) * limit

    const bank = await NganHang.findById(id)
    if (!bank) {
      logger.warn(`Không tìm thấy ngân hàng với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ngân hàng")
    }

    const [branches, total] = await Promise.all([
      ChiNhanh.find({ MaNH: id }).populate("MaNH", "TenNH").sort({ createdAt: -1 }).skip(skip).limit(limit),
      ChiNhanh.countDocuments({ MaNH: id }),
    ])

    logger.info(`Lấy danh sách chi nhánh theo ngân hàng thành công: ${branches.length} chi nhánh`)
    return ResponseInf.success(res, 200, "Lấy danh sách chi nhánh theo ngân hàng thành công", {
      bank: bank.TenNH,
      branches,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách chi nhánh theo ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Tìm kiếm chi nhánh theo vị trí địa lý (Haversine theo km)
export const searchBranchesByLocation = async (req: Request, res: Response) => {
  try {
    const lat = Number(req.query.lat)
    const lng = Number(req.query.lng)
    const radius = Number(req.query.radius ?? 10)
    const MaNH = req.query.MaNH && isObjectId(req.query.MaNH) ? String(req.query.MaNH) : undefined

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      logger.warn("Tìm kiếm chi nhánh theo vị trí thất bại: Thiếu hoặc sai tọa độ")
      return ResponseInf.failed(res, 400, "Thiếu hoặc sai tọa độ vị trí")
    }

    const query: any = {
      KinhDo: { $ne: null },
      ViDo: { $ne: null },
      $expr: {
        $lte: [
          {
            $multiply: [
              {
                $acos: {
                  $add: [
                    {
                      $multiply: [
                        { $sin: { $multiply: [{ $divide: ["$ViDo", 180] }, Math.PI] } },
                        { $sin: { $multiply: [{ $divide: [lat, 180] }, Math.PI] } },
                      ],
                    },
                    {
                      $multiply: [
                        { $cos: { $multiply: [{ $divide: ["$ViDo", 180] }, Math.PI] } },
                        { $cos: { $multiply: [{ $divide: [lat, 180] }, Math.PI] } },
                        { $cos: { $multiply: [{ $divide: [{ $subtract: ["$KinhDo", lng] }, 180] }, Math.PI] } },
                      ],
                    },
                  ],
                },
              },
              6371, // bán kính Trái Đất (km)
            ],
          },
          radius,
        ],
      },
    }

    if (MaNH) query.MaNH = new mongoose.Types.ObjectId(MaNH)

    const branches = await ChiNhanh.find(query).populate("MaNH", "TenNH")

    logger.info(`Tìm kiếm chi nhánh theo vị trí thành công: ${branches.length} chi nhánh`)
    return ResponseInf.success(res, 200, "Tìm kiếm chi nhánh theo vị trí thành công", branches)
  } catch (error: any) {
    logger.error("Lỗi tìm kiếm chi nhánh theo vị trí: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}
