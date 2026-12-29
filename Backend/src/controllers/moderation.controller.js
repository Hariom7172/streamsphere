import { randomUUID } from "node:crypto";
import { User } from "../models/user.model.js";
import { Report } from "../models/report.model.js";
import { Comment } from "../models/comment.model.js";
import { Video } from "../models/video.model.js";
import { field, objectId, pagination } from "../utils/validation.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const models = new Map([["comment", Comment], ["video", Video], ["user", User]]);
const send = (res, data, code = 200) => res.status(code).json(new ApiResponse(code, data));

export async function report(req, res) {
  const { targetType, category } = req.body || {};
  const Model = models.get(targetType);
  if (!Model || typeof category !== "string") throw new ApiError(400, "Choose a target and category");
  const targetId = objectId(req.body.targetId);
  const target = await Model.findById(targetId).select("owner title username content videoId takenDown suspended isPublished").lean();
  if (!target || target.takenDown || target.suspended || target.isPublished === false ||
    (Model === Comment && !await Video.exists({ _id: target.videoId, isPublished: true }))) {
    throw new ApiError(404, "Item unavailable");
  }
  const subjectOwner = Model === User ? targetId : target.owner;
  if (subjectOwner.equals(req.user._id)) throw new ApiError(400, "You cannot report yourself");
  const created = await Report.create({ targetType, category, targetId, subjectOwner, reporter: req.user._id,
    evidence: target.content || target.title || target.username, reason: field(req.body.reason, "reason", 800, true) });
  send(res, { _id: created._id, status: created.status }, 201);
}

export async function reports(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const admin = req.path === "/admin/reports";
  const filter = admin ? {} : { $or: [
    { reporter: req.user._id },
    { subjectOwner: req.user._id, status: { $in: ["actioned", "appealed", "upheld", "restored"] } },
  ] };
  if (admin && req.query.status) filter.status = field(req.query.status, "status", 16);
  const rows = await Report.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  const items = rows.slice(0, limit).map(row => {
    if (admin) return row;
    const { _id, targetType, targetId, category, status, createdAt } = row;
    const mine = row.subjectOwner.equals(req.user._id);
    // Keep reporter identity, evidence, appeal and staff notes out of peer responses.
    return { _id, targetType, targetId, category, status, mine, createdAt };
  });
  send(res, { items, page, hasNextPage: rows.length > limit });
}

export async function appeal(req, res) {
  let owner = req.user?._id;
  const filter = { status: "actioned", pending: null };
  if (owner) filter._id = objectId(req.params.id);
  else {
    const email = field(req.body?.email, "email", 254).toLowerCase();
    const password = req.body?.password;
    const user = await User.findOne({ email, suspended: true });
    if (!user || typeof password !== "string" || !await user.isPasswordCorrect(password)) {
      throw new ApiError(401, "Could not verify suspended account");
    }
    owner = user._id;
    filter.targetType = "user";
    filter._id = user.moderationReport;
  }
  const row = await Report.findOneAndUpdate({ ...filter, subjectOwner: owner }, {
    $set: { status: "appealed", appeal: field(req.body?.appeal, "appeal", 800) },
    $push: { history: { actor: owner, action: "appeal" } },
  });
  if (!row) throw new ApiError(404, "No appeal available");
  send(res, { status: "appealed" });
}

export async function review(req, res) {
  const id = objectId(req.params.id);
  const actor = req.user._id;
  const note = field(req.body?.note, "decision note", 500);
  const action = field(req.body?.action, "action", 20);
  const transitions = new Map([
    ["dismiss", [["open"], "dismissed"]], ["restrict", [["open"], "actioned"]],
    ["uphold", [["appealed"], "upheld"]], ["restore", [["actioned", "appealed", "upheld"], "restored"]],
  ]);
  if (!transitions.has(action)) throw new ApiError(400, "Unknown decision");
  const [from, status] = transitions.get(action);
  const eligible = { _id: id, status: { $in: from }, subjectOwner: { $ne: actor }, reporter: { $ne: actor } };
  // Persist intent first. A retry of the same decision can finish after an interruption.
  const row = await Report.findOneAndUpdate({ ...eligible, pending: null },
    { $set: { pending: action }, $push: { history: { actor, action: "request-" + action, note } } }) ||
    await Report.findOne({ ...eligible, pending: action });
  if (!row) throw new ApiError(409, "Ineligible reviewer or decision");
  const intent = { ...eligible, pending: action };
  if (["restrict", "restore"].includes(action)) {
    const restrict = action === "restrict";
    const Model = models.get(row.targetType);
    const account = Model === User;
    const filter = { _id: row.targetId, moderationReport: restrict ? { $in: [null, id] } : id };
    if (account) filter.role = { $ne: "admin" };
    const fields = account ? { suspended: restrict, sessionId: randomUUID() } : { takenDown: restrict };
    if (Model === Video) fields.isPublished = false; // Author chooses when to republish.
    fields.moderationReport = restrict ? id : null;
    const result = await Model.updateOne(filter, { $set: fields, ...(account ? { $unset: { refreshToken: 1 } } : {}) });
    if (!result.matchedCount && (restrict || !await Model.exists({ _id: row.targetId, moderationReport: null }))) {
      await Report.updateOne(intent, { $unset: { pending: 1 }, $push: { history: { actor, action: "unavailable" } } });
      throw new ApiError(409, "Item missing, protected or already under review");
    }
  }
  const done = await Report.updateOne(intent, {
    $set: { status }, $unset: { pending: 1 }, $push: { history: { actor, action, note } },
  });
  if (!done.matchedCount) throw new ApiError(409, "Review already changed");
  send(res, { status });
}
