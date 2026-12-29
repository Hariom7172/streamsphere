import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function authenticate(optional) {
  return asyncHandler(async (req, _res, next) => {
    const token = req.cookies?.accessToken || req.header("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
    let claims;
    if (token) {
      try {
        claims = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      } catch {
        if (!optional) throw new ApiError(401, "Invalid or expired access token");
      }
    }
    if (claims?._id) {
      req.sessionId = claims.sid ?? null;
      req.user = await User.findOne({ _id: claims._id, sessionId: claims.sid ?? null, suspended: { $ne: true } })
        .select("-password -refreshToken -watchHistory");
    }
    const account = req.get("X-Account");
    if (account && req.user && account !== String(req.user._id)) {
      throw new ApiError(409, "Account changed. Reload this page.");
    }
    const expected = req.get("X-Session-Expected") === "1" && req.path !== "/logout";
    if (!req.user && (!optional || expected)) throw new ApiError(401, "Please log in");
    next();
  });
}

export const verifyJWT = authenticate(false);
export const optionalVerifyJWT = authenticate(true);

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return next(new ApiError(403, "Administrator access required"));
  next();
}
