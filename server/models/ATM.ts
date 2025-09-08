import mongoose, { Document, Schema, Model, Query } from 'mongoose';

// Enum cho tình trạng ATM
export enum TinhTrangATM {
  HOAT_DONG = 'HOAT_DONG',
  BAO_TRI = 'BAO_TRI',
  NGUNG_HOAT_DONG = 'NGUNG_HOAT_DONG',
  HONG_HOC = 'HONG_HOC'
}

// Interface tài liệu ATM
export interface IATM extends Document {
  DiaChi: string;          // Địa chỉ ATM
  TinhTrang: TinhTrangATM; // Tình trạng hoạt động
  Sdt?: string;            // Số điện thoại (tùy chọn)
  HinhAnh?: string;        // Đường dẫn hình ảnh (tùy chọn)
  KinhDo?: number;         // Kinh độ (tùy chọn)
  ViDo?: number;           // Vĩ độ (tùy chọn)
  MaCN: mongoose.Types.ObjectId; // Tham chiếu đến chi nhánh
  Ngay: Date;              // Ngày (thuộc tính của quan hệ)
  
  // Instance methods
  isOperational(): boolean;
  setMaintenance(): Promise<IATM>;
  setOperational(): Promise<IATM>;
  calculateDistance(lat: number, lng: number): number;
}

// Interface cho Static methods
export interface IATMModel extends Model<IATM> {
  findByBranch(MaCN: string): Query<IATM[], IATM>;
  findOperational(): Query<IATM[], IATM>;
  findByStatus(TinhTrang: TinhTrangATM): Query<IATM[], IATM>;
  findNearby(lat: number, lng: number, radius?: number): Promise<IATM[]>;
  getStatistics(): Promise<{
    total: number;
    operational: number;
    maintenance: number;
    outOfOrder: number;
    stopped: number;
  }>;
}

// Định nghĩa schema cho ATM
const atmSchema = new Schema<IATM>({
  DiaChi: {
    type: String,
    required: true,
    maxlength: 500,
    trim: true,
  },
  TinhTrang: {
    type: String,
    required: true,
    enum: Object.values(TinhTrangATM),
    default: TinhTrangATM.HOAT_DONG,
  },
  Sdt: {
    type: String,
    match: [/^(0|\+84)[0-9]{9,10}$/, 'Số điện thoại không hợp lệ'],
    default: null,
    trim: true,
  },
  HinhAnh: {
    type: String,
    maxlength: 255,
    default: null,
    trim: true,
  },
  KinhDo: {
    type: Number,
    min: -180,
    max: 180,
    default: null,
  },
  ViDo: {
    type: Number,
    min: -90,
    max: 90,
    default: null,
  },
  MaCN: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'ChiNhanh', // Reference đến collection ChiNhanh
  },
  Ngay: {
    type: Date,
    required: true,
    default: Date.now,
  },
}, {
  timestamps: true, // Tự động thêm createdAt và updatedAt
  collection: 'atm'
});

// Index cho tìm kiếm và performance
atmSchema.index({ DiaChi: 'text' });
atmSchema.index({ MaCN: 1 }); // Index cho foreign key
atmSchema.index({ TinhTrang: 1 }); // Index cho tìm kiếm theo tình trạng
atmSchema.index({ Ngay: 1 }); // Index cho thuộc tính Ngay
atmSchema.index({ KinhDo: 1, ViDo: 1 }); // Index cho tìm kiếm địa lý
atmSchema.index({ 
  KinhDo: '2dsphere', 
  ViDo: '2dsphere' 
}); // Index 2dsphere cho tìm kiếm địa lý nâng cao

// Virtual field để tính khoảng cách (cần KinhDo, ViDo)
atmSchema.virtual('location').get(function() {
  if (this.KinhDo && this.ViDo) {
    return {
      type: 'Point',
      coordinates: [this.KinhDo, this.ViDo]
    };
  }
  return null;
});

// Pre-save middleware để validate MaCN tồn tại
atmSchema.pre('save', async function(next) {
  const ChiNhanh = mongoose.model('ChiNhanh');
  const chiNhanh = await ChiNhanh.findById(this.MaCN);
  
  if (!chiNhanh) {
    const error = new Error(`Chi nhánh với ID ${this.MaCN} không tồn tại`);
    return next(error);
  }
  
  next();
});

// Instance methods
atmSchema.methods.isOperational = function(): boolean {
  return this.TinhTrang === TinhTrangATM.HOAT_DONG;
};

atmSchema.methods.setMaintenance = async function(): Promise<IATM> {
  this.TinhTrang = TinhTrangATM.BAO_TRI;
  return await this.save();
};

atmSchema.methods.setOperational = async function(): Promise<IATM> {
  this.TinhTrang = TinhTrangATM.HOAT_DONG;
  return await this.save();
};

atmSchema.methods.calculateDistance = function(lat: number, lng: number): number {
  if (!this.KinhDo || !this.ViDo) {
    return -1; // Không có tọa độ
  }
  
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat - this.ViDo) * Math.PI / 180;
  const dLon = (lng - this.KinhDo) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(this.ViDo * Math.PI / 180) * Math.cos(lat * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;
  
  return Math.round(distance * 100) / 100; // Round to 2 decimal places
};

// Static methods
atmSchema.statics.findByBranch = function(MaCN: string): Query<IATM[], IATM> {
  return this.find({ MaCN });
};

atmSchema.statics.findOperational = function(): Query<IATM[], IATM> {
  return this.find({ TinhTrang: TinhTrangATM.HOAT_DONG });
};

atmSchema.statics.findByStatus = function(TinhTrang: TinhTrangATM): Query<IATM[], IATM> {
  return this.find({ TinhTrang });
};

atmSchema.statics.findNearby = async function(
  lat: number, 
  lng: number, 
  radius: number = 10
): Promise<IATM[]> {
  return await this.aggregate([
    {
      $match: {
        KinhDo: { $exists: true, $ne: null },
        ViDo: { $exists: true, $ne: null }
      }
    },
    {
      $addFields: {
        distance: {
          $multiply: [
            6371, // Earth radius in km
            {
              $acos: {
                $add: [
                  {
                    $multiply: [
                      { $sin: { $degreesToRadians: "$ViDo" } },
                      { $sin: { $degreesToRadians: lat } }
                    ]
                  },
                  {
                    $multiply: [
                      { $cos: { $degreesToRadians: "$ViDo" } },
                      { $cos: { $degreesToRadians: lat } },
                      { $cos: { $degreesToRadians: { $subtract: ["$KinhDo", lng] } } }
                    ]
                  }
                ]
              }
            }
          ]
        }
      }
    },
    { $match: { distance: { $lte: radius } } },
    { $sort: { distance: 1 } }
  ]);
};

atmSchema.statics.getStatistics = async function(): Promise<{
  total: number;
  operational: number;
  maintenance: number;
  outOfOrder: number;
  stopped: number;
}> {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$TinhTrang',
        count: { $sum: 1 }
      }
    }
  ]);
  
  const result = {
    total: 0,
    operational: 0,
    maintenance: 0,
    outOfOrder: 0,
    stopped: 0
  };
  
  stats.forEach(stat => {
    result.total += stat.count;
    switch (stat._id) {
      case TinhTrangATM.HOAT_DONG:
        result.operational = stat.count;
        break;
      case TinhTrangATM.BAO_TRI:
        result.maintenance = stat.count;
        break;
      case TinhTrangATM.HONG_HOC:
        result.outOfOrder = stat.count;
        break;
      case TinhTrangATM.NGUNG_HOAT_DONG:
        result.stopped = stat.count;
        break;
    }
  });
  
  return result;
};

// Model ATM với type safety
const ATM = mongoose.model<IATM, IATMModel>('ATM', atmSchema);
export default ATM;