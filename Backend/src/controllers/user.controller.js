import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { field } from "../utils/validation.js";
import { withUploads } from "../utils/cloudinary.js";
import { User } from "../models/user.model.js";
import { Subscription } from "../models/subscription.model.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};
const profileFields = "fullname username email avatar coverImage createdAt role";

// New sessions use a digest. The raw alternative accepts pre-RC sessions until rotation.
const digest = token => "sha256:" + createHash("sha256").update(token).digest("hex");
const matching = token => ({ $in: [digest(token), token] });

function emailAddress(value) {
  const email = field(value, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Invalid email");
  return email;
}

function validatePassword(value) {
  if (typeof value !== "string" || !value.trim() || value.length < 6 || Buffer.byteLength(value) > 72) {
    throw new ApiError(400, "Password needs at least 6 characters and at most 72 bytes");
  }
}

const registerUser = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const fullname = field(body.fullname, "full name", 100);
  const username = field(body.username, "username", 40).toLowerCase();
  if (!/^[a-z0-9_.-]+$/.test(username) || /^\.{1,2}$/.test(username)) {
    throw new ApiError(400, "Use letters, numbers, underscores, periods or hyphens for username");
  }
  const email = emailAddress(body.email);
  validatePassword(body.password);
  if (await User.exists({ $or: [{ username }, { email }] })) {
    throw new ApiError(409, "User with email or username already exists");
  }
  const create = ({ avatar, coverImage }) => User.create({
    fullname, username, email, password: body.password,
    avatar: avatar?.secure_url || "", avatarPublicId: avatar?.public_id || "",
    coverImage: coverImage?.secure_url || "", coverImagePublicId: coverImage?.public_id || "",
  });
  const created = Object.keys(req.files || {}).length ? await withUploads(req.files, create) : await create({});
  const profile = await User.findById(created._id).select(profileFields);
  return res.status(201).json(new ApiResponse(201, profile, "User registered successfully"));
});

function sendSession(res, accessToken, refreshToken, profile = {}) {
  res.cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, cookieOptions)
    .json(new ApiResponse(200, profile, "Session ready"));
}

function clearSession(res) {
  res.clearCookie("accessToken", cookieOptions).clearCookie("refreshToken", cookieOptions);
}

const loginUser = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body || {};
  const identity = email ? { email: field(email, "email", 254).toLowerCase() }
    : { username: field(username, "username", 100).toLowerCase() };
  if (typeof password !== "string" || !password) throw new ApiError(400, "Password is required");
  const user = await User.findOne(identity).select("username fullname email password suspended");
  if (!user || !(await user.isPasswordCorrect(password))) throw new ApiError(401, "Invalid user credentials");

  if (user.suspended) throw new ApiError(403, "Account suspended. Use the appeal form.");
  user.sessionId = randomUUID();
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  const profile = await User.findOneAndUpdate({ _id: user._id, password: user.password, suspended: { $ne: true } },
    { $set: { refreshToken: digest(refreshToken), sessionId: user.sessionId } }, { returnDocument: "after" }).select(profileFields);
  if (!profile) throw new ApiError(401, "Please log in again");
  sendSession(res, accessToken, refreshToken, profile);
});

const logoutUser = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (req.user || (typeof refreshToken === "string" && refreshToken)) {
    const filter = req.user ? { _id: req.user._id, sessionId: req.sessionId } : { refreshToken: matching(refreshToken) };
    await User.updateOne(filter, { $unset: { refreshToken: 1 }, $set: { sessionId: randomUUID() } });
  }
  clearSession(res);
  res.json(new ApiResponse(200, {}, "Logged out"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const incoming = req.cookies?.refreshToken || req.body?.refreshToken;
  let claims;
  try {
    claims = jwt.verify(incoming, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }
  if (req.get("X-Account") && req.get("X-Account") !== String(claims._id)) {
    throw new ApiError(409, "Account changed. Reload this page.");
  }
  const filter = { _id: claims._id, refreshToken: matching(incoming), suspended: { $ne: true }, sessionId: claims.sid ?? null };
  const user = await User.findOne(filter).select("username fullname email +sessionId");
  if (!user) throw new ApiError(401, "Session expired");
  user.sessionId ||= randomUUID();
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  const result = await User.updateOne(filter, { $set: { refreshToken: digest(refreshToken), sessionId: user.sessionId } });
  if (!result.matchedCount) throw new ApiError(401, "Session expired");
  sendSession(res, accessToken, refreshToken);
});

const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  validatePassword(newPassword);
  const user = await User.findById(req.user._id);
  if (typeof oldPassword !== "string" || !user || !(await user.isPasswordCorrect(oldPassword))) {
    throw new ApiError(400, "Invalid old password");
  }
  user.password = newPassword;
  user.sessionId = randomUUID();
  user.set("refreshToken", null);
  await user.save();
  clearSession(res);
  res.json(new ApiResponse(200, {}, "Password changed. Please log in again."));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  const { _id, username, email, fullname, avatar, coverImage, createdAt, role } = req.user;
  res.json(new ApiResponse(200, { _id, username, email, fullname, avatar, coverImage, createdAt, role }));
});

const updateAccountDetails = asyncHandler(async (req, res) => {
  const fullname = field(req.body?.fullname, "full name", 100);
  const email = emailAddress(req.body?.email);
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { fullname, email } },
    { returnDocument: "after", runValidators: true }).select(profileFields);
  res.json(new ApiResponse(200, user, "Account updated"));
});

function updateImage(name) {
  return asyncHandler(async (req, res) => {
    const remove = req.method === "DELETE";
    if (!remove && !req.file) throw new ApiError(400, "Missing image");
    const key = name + "PublicId";
    const user = await withUploads(remove ? {} : { [name]: [req.file] }, async assets => {
      // Mongoose hydrates a missing legacy cover ID with the default empty string.
      // Still require an exact match once an image has been saved.
      const previous = req.user[key] || { $in: [null, ""] };
      const updated = await User.findOneAndUpdate({ _id: req.user._id, [key]: previous },
        { $set: { [name]: remove ? "" : assets[name].secure_url, [key]: remove ? "" : assets[name].public_id } },
        { returnDocument: "after" }).select(profileFields);
      if (!updated) throw new ApiError(409, "Please retry the image update");
      return updated;
    }, req.user[key]);
    res.json(new ApiResponse(200, user, remove ? "Image removed" : "Image updated"));
  });
}
const updateUserAvatar = updateImage("avatar");
const updateUsercoverImage = updateImage("coverImage");

const getUserChannelProfile = asyncHandler(async (req, res) => {
  const username = field(req.params.username, "username", 100).toLowerCase();
  const channel = await User.findOne({ username, suspended: { $ne: true } }).select("fullname username avatar coverImage").lean();
  if (!channel) throw new ApiError(404, "Channel not found");
  const [subscribersCount, channelIsSubscribedToCount, following] = await Promise.all([
    Subscription.countDocuments({ channel: channel._id }),
    Subscription.countDocuments({ subscriber: channel._id }),
    req.user && Subscription.exists({ subscriber: req.user._id, channel: channel._id }),
  ]);
  res.json(new ApiResponse(200, { ...channel, subscribersCount, channelIsSubscribedToCount,
    isSubscribed: Boolean(following) }));
});

const getWatchHistory = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("watchHistory").populate({
    path: "watchHistory", match: { isPublished: true },
    select: "title thumbnail owner views channelTitle duration",
    populate: { path: "owner", select: "username avatar fullname" },
  }).lean();
  res.json(new ApiResponse(200, user?.watchHistory || []));
});

export {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  changeCurrentPassword,
  getCurrentUser,
  updateAccountDetails,
  updateUserAvatar,
  updateUsercoverImage,
  getUserChannelProfile,
  getWatchHistory,
};
