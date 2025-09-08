import mongoose, { Document, Schema } from 'mongoose';

// Interface tài liệu NganHang
export interface IBank extends Document {
  TenNH: string;     // Tên Ngân Hàng
  DiaChi: string;    // Địa chỉ ngân hàng
  Sdt: string;       // Số điện thoại
  HinhAnh?: string;  // Đường dẫn hình ảnh (tùy chọn)
  KinhDo?: number;   // Kinh độ (tùy chọn)
  ViDo?: number;     // Vĩ độ (tùy chọn)
}

// Định nghĩa schema cho NganHang
const nganHangSchema = new Schema<IBank>({
  TenNH: {
    type: String,
    required: true,
    maxlength: 100,
    match: [/^[a-zA-ZÀ-ỹ0-9\s\-\.]+$/, 'Tên ngân hàng chứa ký tự không hợp lệ'],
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
}, {
  timestamps: true, // Tự động thêm createdAt và updatedAt
  collection: 'ngan_hang'
});

// Index cho tìm kiếm
nganHangSchema.index({ TenNH: 'text', DiaChi: 'text' });
nganHangSchema.index({ KinhDo: 1, ViDo: 1 }); // Index cho tìm kiếm địa lý

// Model NganHang
const NganHang = mongoose.model<IBank>('NganHang', nganHangSchema);
export default NganHang;