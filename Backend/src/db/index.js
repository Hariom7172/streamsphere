import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

export default function connectDB() {
  return mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.DB_NAME || DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });
}
