import { cleanupLocalFiles } from "../utils/cleanupLocalFiles.js";

export const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,
    requestId: req.id,
    statusCode: 404,
    message: "Route not found",
    errors: [],
  });
};

export const errorHandler = async (err, req, res, next) => {
  await cleanupLocalFiles(req.files || [req.file]);
  if (res.headersSent) return next(err);
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  if (err.type === "entity.parse.failed") {
    message = "Invalid JSON";
  } else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid access token";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Access token expired";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Invalid fields: " + Object.keys(err.errors).join(", ");
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File exceeds the upload limit" : err.message;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "Duplicate value: " + Object.keys(err.keyValue || {}).join(", ");
  }

  if (statusCode >= 500) {
    console.error("API error", req.id, req.method, req.route?.path, statusCode);
    message = statusCode === 502 ? "Media service unavailable. Please retry." : "Internal Server Error";
  }

  return res.status(statusCode).json({
    success: false,
    requestId: req.id,
    statusCode,
    message,
    errors: err.errors && Array.isArray(err.errors) ? err.errors : [],
  });
};
