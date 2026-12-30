import { ApiError } from "./ApiError.js";

export function field(value, name, max, optional = false) {
  if (optional && value == null) return "";
  if (typeof value !== "string" || (!optional && !value.trim()) || value.trim().length > max) {
    throw new ApiError(400, "Invalid " + name + " (maximum " + max + " characters)");
  }
  return value.trim();
}
