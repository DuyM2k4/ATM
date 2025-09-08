// Utility functions for input validation
import validator from "validator"

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

export const validateEmail = (email: string): boolean => {
  return validator.isEmail(email) && email.length <= 254
}

export const validatePassword = (password: string): ValidationResult => {
  const errors: string[] = []

  if (!password || password.length < 6) {
    errors.push("Mật khẩu phải có ít nhất 6 ký tự")
  }

  if (password.length > 128) {
    errors.push("Mật khẩu không được quá 128 ký tự")
  }

  if (!/(?=.*[a-z])/.test(password)) {
    errors.push("Mật khẩu phải có ít nhất 1 chữ thường")
  }

  if (!/(?=.*[A-Z])/.test(password)) {
    errors.push("Mật khẩu phải có ít nhất 1 chữ hoa")
  }

  if (!/(?=.*\d)/.test(password)) {
    errors.push("Mật khẩu phải có ít nhất 1 số")
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export const validatePhoneNumber = (phone: string): boolean => {
  // Vietnamese phone number validation
  const phoneRegex = /^(\+84|84|0)(3|5|7|8|9)[0-9]{8}$/
  return phoneRegex.test(phone.replace(/\s/g, ""))
}

export const validateCoordinates = (lat?: number, lng?: number): ValidationResult => {
  const errors: string[] = []

  if (lat !== undefined && lat !== null) {
    if (typeof lat !== "number" || lat < -90 || lat > 90) {
      errors.push("Vĩ độ phải nằm trong khoảng -90 đến 90")
    }
  }

  if (lng !== undefined && lng !== null) {
    if (typeof lng !== "number" || lng < -180 || lng > 180) {
      errors.push("Kinh độ phải nằm trong khoảng -180 đến 180")
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export const sanitizeString = (str: string): string => {
  return validator.escape(str.trim())
}

export const validateObjectId = (id: string): boolean => {
  return /^[0-9a-fA-F]{24}$/.test(id)
}
