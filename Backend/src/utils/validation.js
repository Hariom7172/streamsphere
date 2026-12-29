import mongoose from "mongoose";
import { ApiError } from "./ApiError.js";

export function field(value, name, max, optional = false) {
  if (optional && value == null) return "";
  if (typeof value !== "string" || (!optional && !value.trim()) || value.trim().length > max) {
    throw new ApiError(400, "Invalid " + name + " (maximum " + max + " characters)");
  }
  return value.trim();
}

export function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new ApiError(400, "Invalid ID");
  return new mongoose.Types.ObjectId(value);
}

export function pagination(query) {
  const page = Math.min(10000, Math.max(parseInt(query.page, 10) || 1, 1));
  const limit = Math.min(50, Math.max(parseInt(query.limit, 10) || 20, 1));
  return { page, limit, skip: (page - 1) * limit };
}
