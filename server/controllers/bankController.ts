import type { Request, Response } from "express"
import NganHang, { type IBank } from "../models/Bank"
import logger from "../utils/logger"
import { ResponseInf, responseMessage } from "../utils/response"
import mongoose from "mongoose"

// Tạo ngân hàng mới
export const createBank = async (req: Request, res: Response) => {
  try {
    const { TenNH, DiaChi, Sdt, HinhAnh, KinhDo, ViDo } = req.body

    // Kiểm tra các trường bắt buộc
    if (!TenNH || !DiaChi || !Sdt) {
      logger.warn("Tạo ngân hàng thất bại: Thiếu trường bắt buộc")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    // Kiểm tra tọa độ hợp lệ nếu được cung cấp
    if (KinhDo !== undefined && KinhDo !== null) {
      if (typeof KinhDo !== "number" || KinhDo < -180 || KinhDo > 180) {
        logger.warn("Tạo ngân hàng thất bại: Kinh độ không hợp lệ")
        return ResponseInf.failed(res, 400, "Kinh độ phải nằm trong khoảng -180 đến 180")
      }
    }

    if (ViDo !== undefined && ViDo !== null) {
      if (typeof ViDo !== "number" || ViDo < -90 || ViDo > 90) {
        logger.warn("Tạo ngân hàng thất bại: Vĩ độ không hợp lệ")
        return ResponseInf.failed(res, 400, "Vĩ độ phải nằm trong khoảng -90 đến 90")
      }
    }

    // Kiểm tra trùng lặp tên ngân hàng và số điện thoại
    const existingBank = await NganHang.findOne({
      $or: [{ TenNH: TenNH.trim() }, { Sdt: Sdt.trim() }],
    })

    if (existingBank) {
      logger.warn(`Tạo ngân hàng thất bại: Đã tồn tại ngân hàng với tên "${TenNH}" hoặc số điện thoại "${Sdt}"`)
      return ResponseInf.failed(res, 409, "Tên ngân hàng hoặc số điện thoại đã tồn tại")
    }

    // Tạo ngân hàng mới
    const bankData: Partial<IBank> = {
      TenNH: TenNH.trim(),
      DiaChi: DiaChi.trim(),
      Sdt: Sdt.trim(),
    }

    // Thêm các trường tùy chọn nếu có
    if (HinhAnh) bankData.HinhAnh = HinhAnh.trim()
    if (KinhDo !== undefined && KinhDo !== null) bankData.KinhDo = KinhDo
    if (ViDo !== undefined && ViDo !== null) bankData.ViDo = ViDo

    const bank = new NganHang(bankData)
    await bank.save()

    logger.info(`Tạo ngân hàng thành công: ${bank._id} - ${TenNH}`)
    return ResponseInf.success(res, 201, "Tạo ngân hàng thành công", bank)
  } catch (error: any) {
    // Xử lý lỗi validation từ Mongoose
    if (error.name === "ValidationError") {
      const errorMessages = Object.values(error.errors).map((err: any) => err.message)
      logger.warn("Lỗi validation tạo ngân hàng: " + errorMessages.join(", "))
      return ResponseInf.failed(res, 400, errorMessages.join(", "))
    }

    logger.error("Lỗi tạo ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách tất cả ngân hàng với tìm kiếm text search
export const getAllBanks = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, search, sortBy = "createdAt", sortOrder = "desc" } = req.query

    // Validate pagination parameters
    const pageNum = Math.max(1, Number(page))
    const limitNum = Math.min(100, Math.max(1, Number(limit))) // Giới hạn tối đa 100 items per page
    const skip = (pageNum - 1) * limitNum

    let query = {}

    // Sử dụng text search index nếu có search term
    if (search && typeof search === "string" && search.trim()) {
      query = {
        $text: { $search: search.trim() },
      }
    }

    // Xây dựng sort object
    const sortOptions: any = {}
    const validSortFields = ["TenNH", "DiaChi", "createdAt", "updatedAt"]
    const sortField = validSortFields.includes(sortBy as string) ? sortBy : "createdAt"
    sortOptions[sortField as string] = sortOrder === "asc" ? 1 : -1

    const banks = await NganHang.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .select("-__v") // Loại bỏ field __v không cần thiết
      .lean() // Tăng performance

    const total = await NganHang.countDocuments(query)
    const totalPages = Math.ceil(total / limitNum)

    logger.info(`Lấy danh sách ngân hàng thành công: ${banks.length}/${total} ngân hàng`)
    return ResponseInf.success(res, 200, "Lấy danh sách ngân hàng thành công", {
      banks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy thông tin ngân hàng theo ID
export const getBankById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ngân hàng không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ngân hàng không hợp lệ")
    }

    const bank = await NganHang.findById(id).select("-__v")
    if (!bank) {
      logger.warn(`Không tìm thấy ngân hàng với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ngân hàng")
    }

    logger.info(`Lấy thông tin ngân hàng thành công: ${id}`)
    return ResponseInf.success(res, 200, "Lấy thông tin ngân hàng thành công", bank)
  } catch (error: any) {
    logger.error("Lỗi lấy thông tin ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Cập nhật thông tin ngân hàng
export const updateBank = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const { TenNH, DiaChi, Sdt, HinhAnh, KinhDo, ViDo } = req.body

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ngân hàng không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ngân hàng không hợp lệ")
    }

    // Kiểm tra ngân hàng tồn tại
    const existingBank = await NganHang.findById(id)
    if (!existingBank) {
      logger.warn(`Không tìm thấy ngân hàng với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ngân hàng")
    }

    // Tạo object update data, chỉ update những field được gửi lên
    const updateData: Partial<IBank> = {}

    if (TenNH !== undefined) {
      if (!TenNH.trim()) {
        return ResponseInf.failed(res, 400, "Tên ngân hàng không được để trống")
      }
      // Kiểm tra trùng tên (trừ chính nó)
      const duplicateName = await NganHang.findOne({
        TenNH: TenNH.trim(),
        _id: { $ne: id },
      })
      if (duplicateName) {
        return ResponseInf.failed(res, 409, "Tên ngân hàng đã tồn tại")
      }
      updateData.TenNH = TenNH.trim()
    }

    if (DiaChi !== undefined) {
      if (!DiaChi.trim()) {
        return ResponseInf.failed(res, 400, "Địa chỉ không được để trống")
      }
      updateData.DiaChi = DiaChi.trim()
    }

    if (Sdt !== undefined) {
      if (!Sdt.trim()) {
        return ResponseInf.failed(res, 400, "Số điện thoại không được để trống")
      }
      // Kiểm tra trùng số điện thoại (trừ chính nó)
      const duplicatePhone = await NganHang.findOne({
        Sdt: Sdt.trim(),
        _id: { $ne: id },
      })
      if (duplicatePhone) {
        return ResponseInf.failed(res, 409, "Số điện thoại đã tồn tại")
      }
      updateData.Sdt = Sdt.trim()
    }

    if (HinhAnh !== undefined) {
      updateData.HinhAnh = HinhAnh ? HinhAnh.trim() : null
    }

    if (KinhDo !== undefined) {
      if (KinhDo !== null && (typeof KinhDo !== "number" || KinhDo < -180 || KinhDo > 180)) {
        return ResponseInf.failed(res, 400, "Kinh độ phải nằm trong khoảng -180 đến 180")
      }
      updateData.KinhDo = KinhDo
    }

    if (ViDo !== undefined) {
      if (ViDo !== null && (typeof ViDo !== "number" || ViDo < -90 || ViDo > 90)) {
        return ResponseInf.failed(res, 400, "Vĩ độ phải nằm trong khoảng -90 đến 90")
      }
      updateData.ViDo = ViDo
    }

    // Nếu không có dữ liệu để update
    if (Object.keys(updateData).length === 0) {
      return ResponseInf.failed(res, 400, "Không có dữ liệu để cập nhật")
    }

    const bank = await NganHang.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
      select: "-__v",
    })

    logger.info(`Cập nhật ngân hàng thành công: ${id}`)
    return ResponseInf.success(res, 200, "Cập nhật ngân hàng thành công", bank)
  } catch (error: any) {
    // Xử lý lỗi validation từ Mongoose
    if (error.name === "ValidationError") {
      const errorMessages = Object.values(error.errors).map((err: any) => err.message)
      logger.warn("Lỗi validation cập nhật ngân hàng: " + errorMessages.join(", "))
      return ResponseInf.failed(res, 400, errorMessages.join(", "))
    }

    logger.error("Lỗi cập nhật ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Xóa ngân hàng
export const deleteBank = async (req: Request, res: Response) => {
  try {
    const { id } = req.params

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ngân hàng không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ngân hàng không hợp lệ")
    }

    const bank = await NganHang.findByIdAndDelete(id)
    if (!bank) {
      logger.warn(`Không tìm thấy ngân hàng với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ngân hàng")
    }

    logger.info(`Xóa ngân hàng thành công: ${id} - ${bank.TenNH}`)
    return ResponseInf.success(res, 200, "Xóa ngân hàng thành công", { deletedBank: bank })
  } catch (error: any) {
    logger.error("Lỗi xóa ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Tìm kiếm ngân hàng theo vị trí địa lý (sử dụng geospatial query)
export const searchBanksByLocation = async (req: Request, res: Response) => {
  try {
    const { lat, lng, radius = 10, limit = 50 } = req.query

    if (!lat || !lng) {
      logger.warn("Tìm kiếm ngân hàng theo vị trí thất bại: Thiếu tọa độ")
      return ResponseInf.failed(res, 400, "Thiếu tọa độ vị trí (lat, lng)")
    }

    const latitude = Number(lat)
    const longitude = Number(lng)
    const searchRadius = Number(radius)
    const searchLimit = Math.min(100, Number(limit)) // Giới hạn tối đa 100

    // Validate coordinates
    if (isNaN(latitude) || isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return ResponseInf.failed(res, 400, "Tọa độ không hợp lệ")
    }

    if (isNaN(searchRadius) || searchRadius <= 0 || searchRadius > 1000) {
      return ResponseInf.failed(res, 400, "Bán kính tìm kiếm phải từ 0 đến 1000 km")
    }

    // Sử dụng MongoDB aggregation pipeline để tính khoảng cách chính xác hơn
    const banks = await NganHang.aggregate([
      {
        $match: {
          KinhDo: { $exists: true, $ne: null },
          ViDo: { $exists: true, $ne: null },
        },
      },
      {
        $addFields: {
          distance: {
            $let: {
              vars: {
                dlat: { $degreesToRadians: { $subtract: ["$ViDo", latitude] } },
                dlng: { $degreesToRadians: { $subtract: ["$KinhDo", longitude] } },
                lat1: { $degreesToRadians: latitude },
                lat2: { $degreesToRadians: "$ViDo" },
              },
              in: {
                $multiply: [
                  6371, // Bán kính Trái Đất tính bằng km
                  {
                    $asin: {
                      $sqrt: {
                        $add: [
                          {
                            $pow: [{ $sin: { $divide: ["$$dlat", 2] } }, 2],
                          },
                          {
                            $multiply: [
                              { $cos: "$$lat1" },
                              { $cos: "$$lat2" },
                              { $pow: [{ $sin: { $divide: ["$$dlng", 2] } }, 2] },
                            ],
                          },
                        ],
                      },
                    },
                  },
                  2,
                ],
              },
            },
          },
        },
      },
      {
        $match: {
          distance: { $lte: searchRadius },
        },
      },
      {
        $sort: { distance: 1 },
      },
      {
        $limit: searchLimit,
      },
      {
        $project: {
          __v: 0,
        },
      },
    ])

    logger.info(`Tìm kiếm ngân hàng theo vị trí thành công: ${banks.length} ngân hàng trong bán kính ${searchRadius}km`)
    return ResponseInf.success(res, 200, "Tìm kiếm ngân hàng theo vị trí thành công", {
      banks,
      searchInfo: {
        center: { latitude, longitude },
        radius: searchRadius,
        unit: "km",
        found: banks.length,
      },
    })
  } catch (error: any) {
    logger.error("Lỗi tìm kiếm ngân hàng theo vị trí: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Thống kê ngân hàng
export const getBankStats = async (req: Request, res: Response) => {
  try {
    const stats = await NganHang.aggregate([
      {
        $group: {
          _id: null,
          totalBanks: { $sum: 1 },
          banksWithLocation: {
            $sum: {
              $cond: [
                {
                  $and: [{ $ne: ["$KinhDo", null] }, { $ne: ["$ViDo", null] }],
                },
                1,
                0,
              ],
            },
          },
          banksWithImage: {
            $sum: {
              $cond: [{ $ne: ["$HinhAnh", null] }, 1, 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalBanks: 1,
          banksWithLocation: 1,
          banksWithImage: 1,
          locationCoverage: {
            $multiply: [{ $divide: ["$banksWithLocation", "$totalBanks"] }, 100],
          },
          imageCoverage: {
            $multiply: [{ $divide: ["$banksWithImage", "$totalBanks"] }, 100],
          },
        },
      },
    ])

    const result = stats[0] || {
      totalBanks: 0,
      banksWithLocation: 0,
      banksWithImage: 0,
      locationCoverage: 0,
      imageCoverage: 0,
    }

    logger.info("Lấy thống kê ngân hàng thành công")
    return ResponseInf.success(res, 200, "Lấy thống kê ngân hàng thành công", result)
  } catch (error: any) {
    logger.error("Lỗi lấy thống kê ngân hàng: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}
