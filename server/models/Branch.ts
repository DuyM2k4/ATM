import mongoose, { Document, Schema } from 'mongoose';

// Interface tài liệu ChiNhanh
export interface IBranch extends Document {
  TenCN: string;     // Tên Chi Nhánh
  DiaChi: string;    // Địa chỉ chi nhánh
  Sdt: string;       // Số điện thoại
  HinhAnh?: string;  // Đường dẫn hình ảnh (tùy chọn)
  KinhDo?: number;   // Kinh độ (tùy chọn)
  ViDo?: number;     // Vĩ độ (tùy chọn)
  MaNH: mongoose.Types.ObjectId; // Tham chiếu đến ngân hàng
  Ngay: Date;        // Ngày (thuộc tính của quan hệ)
}

// Định nghĩa schema cho ChiNhanh
const chiNhanhSchema = new Schema<IBranch>({
  TenCN: {
    type: String,
    required: true,
    maxlength: 100,
    match: [/^[a-zA-ZÀ-ỹ0-9\s\-\.]+$/, 'Tên chi nhánh chứa ký tự không hợp lệ'],
    trim: true,
  },
  DiaChi: {
    type: String,
    required: true,
    maxlength: 500,
    trim: true,
  },
  Sdt: {
    type: String,
    required: true,
    match: [/^(0|\+84)[0-9]{9,10}$/, 'Số điện thoại không hợp lệ'],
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
  MaNH: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'NganHang', // Reference đến collection NganHang
  },
  Ngay: {
    type: Date,
    required: true,
    default: Date.now,
  },
}, {
  timestamps: true, // Tự động thêm createdAt và updatedAt
  collection: 'chi_nhanh'
});

// Index cho tìm kiếm và performance
chiNhanhSchema.index({ TenCN: 'text', DiaChi: 'text' });
chiNhanhSchema.index({ MaNH: 1 }); // Index cho foreign key
chiNhanhSchema.index({ Ngay: 1 }); // Index cho thuộc tính Ngay
chiNhanhSchema.index({ KinhDo: 1, ViDo: 1 }); // Index cho tìm kiếm địa lý

// Pre-save middleware để validate MaNH tồn tại
chiNhanhSchema.pre('save', async function(next) {
  const NganHang = mongoose.model('NganHang');
  const nganHang = await NganHang.findById(this.MaNH);
  
  if (!nganHang) {
    const error = new Error(`Ngân hàng với ID ${this.MaNH} không tồn tại`);
    return next(error);
  }
  
  next();
});

// Model ChiNhanh
const ChiNhanh = mongoose.model<IBranch>('ChiNhanh', chiNhanhSchema);
export default ChiNhanh;