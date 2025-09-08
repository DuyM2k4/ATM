import type { Request, Response } from "express"
import ATM, { TinhTrangATM } from "../models/ATM"
import ChiNhanh from "../models/Branch"
import logger from "../utils/logger"
import { ResponseInf, responseMessage } from "../utils/response"
import mongoose from "mongoose"

// Tạo ATM mới
export const createATM = async (req: Request, res: Response) => {
  try {
    const { DiaChi, TinhTrang, Sdt, HinhAnh, KinhDo, ViDo, MaCN, Ngay } = req.body

    // Kiểm tra các trường bắt buộc
    if (!DiaChi || !MaCN) {
      logger.warn("Tạo ATM thất bại: Thiếu trường bắt buộc")
      return ResponseInf.failed(res, 400, responseMessage.COMMON.MISSING_FIELDS)
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(MaCN)) {
      logger.warn(`Tạo ATM thất bại: ID chi nhánh không hợp lệ: ${MaCN}`)
      return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
    }

    // Kiểm tra chi nhánh tồn tại (middleware pre-save sẽ kiểm tra, nhưng tốt hơn là kiểm tra trước)
    const branch = await ChiNhanh.findById(MaCN)
    if (!branch) {
      logger.warn(`Tạo ATM thất bại: Chi nhánh với ID ${MaCN} không tồn tại`)
      return ResponseInf.failed(res, 404, "Chi nhánh không tồn tại")
    }

    // Tạo ATM mới
    const atm = new ATM({
      DiaChi,
      TinhTrang: TinhTrang || TinhTrangATM.HOAT_DONG,
      Sdt,
      HinhAnh,
      KinhDo,
      ViDo,
      MaCN,
      Ngay: Ngay || new Date(),
    })

    await atm.save()

    // Populate thông tin chi nhánh
    await atm.populate("MaCN", "TenCN")

    logger.info(`Tạo ATM thành công: ${atm._id}`)
    return ResponseInf.success(res, 201, "Tạo ATM thành công", atm)
  } catch (error: any) {
    logger.error("Lỗi tạo ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách tất cả ATM
export const getAllATMs = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, search, MaCN, TinhTrang } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = {}

    // Text search trên DiaChi
    if (search) {
      query.$text = { $search: search as string }
    }

    // Filter theo chi nhánh
    if (MaCN) {
      if (!mongoose.Types.ObjectId.isValid(MaCN as string)) {
        return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
      }
      query.MaCN = MaCN
    }

    // Filter theo tình trạng
    if (TinhTrang) {
      if (!Object.values(TinhTrangATM).includes(TinhTrang as TinhTrangATM)) {
        return ResponseInf.failed(res, 400, "Tình trạng không hợp lệ")
      }
      query.TinhTrang = TinhTrang
    }

    const atms = await ATM.find(query).populate("MaCN", "TenCN").sort({ createdAt: -1 }).skip(skip).limit(Number(limit))

    const total = await ATM.countDocuments(query)

    logger.info(`Lấy danh sách ATM thành công: ${atms.length} ATM`)
    return ResponseInf.success(res, 200, "Lấy danh sách ATM thành công", {
      atms,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy thông tin ATM theo ID
export const getATMById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ATM không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ATM không hợp lệ")
    }

    const atm = await ATM.findById(id).populate("MaCN", "TenCN")
    if (!atm) {
      logger.warn(`Không tìm thấy ATM với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ATM")
    }

    logger.info(`Lấy thông tin ATM thành công: ${id}`)
    return ResponseInf.success(res, 200, "Lấy thông tin ATM thành công", atm)
  } catch (error: any) {
    logger.error("Lỗi lấy thông tin ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Cập nhật thông tin ATM
export const updateATM = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const updateData = { ...req.body }

    // Validate ATM ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ATM không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ATM không hợp lệ")
    }

    // Nếu có MaCN trong updateData, kiểm tra chi nhánh tồn tại
    if (updateData.MaCN) {
      if (!mongoose.Types.ObjectId.isValid(updateData.MaCN)) {
        logger.warn(`ID chi nhánh không hợp lệ: ${updateData.MaCN}`)
        return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
      }

      const branch = await ChiNhanh.findById(updateData.MaCN)
      if (!branch) {
        logger.warn(`Cập nhật ATM thất bại: Chi nhánh với ID ${updateData.MaCN} không tồn tại`)
        return ResponseInf.failed(res, 404, "Chi nhánh không tồn tại")
      }
    }

    // Validate TinhTrang nếu có
    if (updateData.TinhTrang && !Object.values(TinhTrangATM).includes(updateData.TinhTrang)) {
      return ResponseInf.failed(res, 400, "Tình trạng không hợp lệ")
    }

    const atm = await ATM.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).populate(
      "MaCN",
      "TenCN",
    )

    if (!atm) {
      logger.warn(`Không tìm thấy ATM với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ATM")
    }

    logger.info(`Cập nhật ATM thành công: ${id}`)
    return ResponseInf.success(res, 200, "Cập nhật ATM thành công", atm)
  } catch (error: any) {
    logger.error("Lỗi cập nhật ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Xóa ATM
export const deleteATM = async (req: Request, res: Response) => {
  try {
    const { id } = req.params

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ATM không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ATM không hợp lệ")
    }

    const atm = await ATM.findByIdAndDelete(id)
    if (!atm) {
      logger.warn(`Không tìm thấy ATM với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ATM")
    }

    logger.info(`Xóa ATM thành công: ${id}`)
    return ResponseInf.success(res, 200, "Xóa ATM thành công")
  } catch (error: any) {
    logger.error("Lỗi xóa ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách ATM theo chi nhánh
export const getATMsByBranch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const { page = 1, limit = 10, TinhTrang } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Validate branch ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID chi nhánh không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
    }

    // Kiểm tra chi nhánh tồn tại
    const branch = await ChiNhanh.findById(id)
    if (!branch) {
      logger.warn(`Không tìm thấy chi nhánh với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy chi nhánh")
    }

    const query: any = { MaCN: id }
    if (TinhTrang) {
      if (!Object.values(TinhTrangATM).includes(TinhTrang as TinhTrangATM)) {
        return ResponseInf.failed(res, 400, "Tình trạng không hợp lệ")
      }
      query.TinhTrang = TinhTrang
    }

    // Sử dụng static method từ model
    const atms = await ATM.findByBranch(id)
      .where(TinhTrang ? { TinhTrang } : {})
      .populate("MaCN", "TenCN")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await ATM.countDocuments(query)

    logger.info(`Lấy danh sách ATM theo chi nhánh thành công: ${atms.length} ATM`)
    return ResponseInf.success(res, 200, "Lấy danh sách ATM theo chi nhánh thành công", {
      branch: branch.TenCN,
      atms,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách ATM theo chi nhánh: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Lấy danh sách ATM đang hoạt động
export const getOperationalATMs = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, MaCN } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = {}
    if (MaCN) {
      if (!mongoose.Types.ObjectId.isValid(MaCN as string)) {
        return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
      }
      query.MaCN = MaCN
    }

    // Sử dụng static method từ model
    const atmsQuery = ATM.findOperational()

    if (MaCN) {
      atmsQuery.where({ MaCN })
    }

    const atms = await atmsQuery.populate("MaCN", "TenCN").sort({ createdAt: -1 }).skip(skip).limit(Number(limit))

    const totalQuery: any = { TinhTrang: TinhTrangATM.HOAT_DONG }
    if (MaCN) {
      totalQuery.MaCN = MaCN
    }
    const total = await ATM.countDocuments(totalQuery)

    logger.info(`Lấy danh sách ATM đang hoạt động thành công: ${atms.length} ATM`)
    return ResponseInf.success(res, 200, "Lấy danh sách ATM đang hoạt động thành công", {
      atms,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    })
  } catch (error: any) {
    logger.error("Lỗi lấy danh sách ATM đang hoạt động: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Cập nhật trạng thái ATM
export const updateATMStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const { TinhTrang } = req.body

    // Validate ATM ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ATM không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ATM không hợp lệ")
    }

    if (!TinhTrang || !Object.values(TinhTrangATM).includes(TinhTrang)) {
      logger.warn(`Cập nhật trạng thái ATM thất bại: Trạng thái không hợp lệ`)
      return ResponseInf.failed(res, 400, "Trạng thái không hợp lệ")
    }

    const atm = await ATM.findById(id)
    if (!atm) {
      logger.warn(`Không tìm thấy ATM với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ATM")
    }

    // Sử dụng instance methods từ model
    if (TinhTrang === TinhTrangATM.HOAT_DONG) {
      atm.setOperational()
    } else if (TinhTrang === TinhTrangATM.BAO_TRI) {
      atm.setMaintenance()
    } else {
      atm.TinhTrang = TinhTrang
    }

    await atm.save()
    await atm.populate("MaCN", "TenCN")

    logger.info(`Cập nhật trạng thái ATM thành công: ${id} - ${TinhTrang}`)
    return ResponseInf.success(res, 200, "Cập nhật trạng thái ATM thành công", atm)
  } catch (error: any) {
    logger.error("Lỗi cập nhật trạng thái ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

// Tìm kiếm ATM theo vị trí địa lý
export const searchATMsByLocation = async (req: Request, res: Response) => {
  try {
    const { lat, lng, radius = 10, MaCN, TinhTrang } = req.query

    if (!lat || !lng) {
      logger.warn("Tìm kiếm ATM theo vị trí thất bại: Thiếu tọa độ")
      return ResponseInf.failed(res, 400, "Thiếu tọa độ vị trí")
    }

    const latitude = Number(lat)
    const longitude = Number(lng)
    const searchRadius = Number(radius)

    // Validate coordinates
    if (isNaN(latitude) || isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return ResponseInf.failed(res, 400, "Tọa độ không hợp lệ")
    }

    const query: any = {
      KinhDo: { $exists: true, $ne: null },
      ViDo: { $exists: true, $ne: null },
    }

    if (MaCN) {
      if (!mongoose.Types.ObjectId.isValid(MaCN as string)) {
        return ResponseInf.failed(res, 400, "ID chi nhánh không hợp lệ")
      }
      query.MaCN = MaCN
    }

    if (TinhTrang) {
      if (!Object.values(TinhTrangATM).includes(TinhTrang as TinhTrangATM)) {
        return ResponseInf.failed(res, 400, "Tình trạng không hợp lệ")
      }
      query.TinhTrang = TinhTrang
    }

    // Sử dụng aggregation để tính khoảng cách
    const atms = await ATM.aggregate([
      { $match: query },
      {
        $addFields: {
          distance: {
            $multiply: [
              6371, // Earth radius in km
              {
                $acos: {
                  $add: [
                    {
                      $multiply: [{ $sin: { $degreesToRadians: "$ViDo" } }, { $sin: { $degreesToRadians: latitude } }],
                    },
                    {
                      $multiply: [
                        { $cos: { $degreesToRadians: "$ViDo" } },
                        { $cos: { $degreesToRadians: latitude } },
                        { $cos: { $degreesToRadians: { $subtract: ["$KinhDo", longitude] } } },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        },
      },
      { $match: { distance: { $lte: searchRadius } } },
      { $sort: { distance: 1 } },
    ])

    // Populate branch information
    await ATM.populate(atms, { path: "MaCN", select: "TenCN" })

    logger.info(`Tìm kiếm ATM theo vị trí thành công: ${atms.length} ATM`)
    return ResponseInf.success(res, 200, "Tìm kiếm ATM theo vị trí thành công", atms)
  } catch (error: any) {
    logger.error("Lỗi tìm kiếm ATM theo vị trí: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

export const searchNearbyATMs = searchATMsByLocation

// Kiểm tra ATM có hoạt động không (sử dụng instance method)
export const checkATMOperational = async (req: Request, res: Response) => {
  try {
    const { id } = req.params

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      logger.warn(`ID ATM không hợp lệ: ${id}`)
      return ResponseInf.failed(res, 400, "ID ATM không hợp lệ")
    }

    const atm = await ATM.findById(id).populate("MaCN", "TenCN")
    if (!atm) {
      logger.warn(`Không tìm thấy ATM với ID: ${id}`)
      return ResponseInf.failed(res, 404, "Không tìm thấy ATM")
    }

    const isOperational = atm.TinhTrang === TinhTrangATM.HOAT_DONG

    logger.info(`Kiểm tra trạng thái ATM thành công: ${id} - ${isOperational ? "Hoạt động" : "Không hoạt động"}`)
    return ResponseInf.success(res, 200, "Kiểm tra trạng thái ATM thành công", {
      atm,
      isOperational,
      status: isOperational ? "Đang hoạt động" : "Không hoạt động",
    })
  } catch (error: any) {
    logger.error("Lỗi kiểm tra trạng thái ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}

export const getATMStats = async (req: Request, res: Response) => {
  try {
    // Thống kê tổng quan ATM
    const totalATMs = await ATM.countDocuments()
    const operationalATMs = await ATM.countDocuments({ TinhTrang: TinhTrangATM.HOAT_DONG })
    const maintenanceATMs = await ATM.countDocuments({ TinhTrang: TinhTrangATM.BAO_TRI })
    const outOfOrderATMs = await ATM.countDocuments({ TinhTrang: TinhTrangATM.HONG_HOC })

    // Thống kê theo chi nhánh
    const atmsByBranch = await ATM.aggregate([
      {
        $group: {
          _id: "$MaCN",
          count: { $sum: 1 },
          operational: {
            $sum: { $cond: [{ $eq: ["$TinhTrang", TinhTrangATM.HOAT_DONG] }, 1, 0] },
          },
          maintenance: {
            $sum: { $cond: [{ $eq: ["$TinhTrang", TinhTrangATM.BAO_TRI] }, 1, 0] },
          },
          outOfOrder: {
            $sum: { $cond: [{ $eq: ["$TinhTrang", TinhTrangATM.HONG_HOC] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: "chinhanhs",
          localField: "_id",
          foreignField: "_id",
          as: "branch",
        },
      },
      {
        $unwind: "$branch",
      },
      {
        $project: {
          branchName: "$branch.TenCN",
          count: 1,
          operational: 1,
          maintenance: 1,
          outOfOrder: 1,
        },
      },
      { $sort: { count: -1 } },
    ])

    const stats = {
      overview: {
        total: totalATMs,
        operational: operationalATMs,
        maintenance: maintenanceATMs,
        outOfOrder: outOfOrderATMs,
        operationalPercentage: totalATMs > 0 ? Math.round((operationalATMs / totalATMs) * 100) : 0,
      },
      byBranch: atmsByBranch,
    }

    logger.info("Lấy thống kê ATM thành công")
    return ResponseInf.success(res, 200, "Lấy thống kê ATM thành công", stats)
  } catch (error: any) {
    logger.error("Lỗi lấy thống kê ATM: " + error.message)
    return ResponseInf.failed(res, 500, responseMessage.COMMON.INTERNAL_SERVER_ERROR)
  }
}
