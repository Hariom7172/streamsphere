import jwt from "jsonwebtoken";

export function validateConfig(env) {
  const required = ["MONGODB_URI", "CORS_ORIGIN", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET",
    "ACCESS_TOKEN_EXPIRES_IN", "REFRESH_TOKEN_EXPIRES_IN", "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const errors = new Set(required.filter(key => !env[key]?.trim()));
  if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) errors.add("MONGODB_URI");
  if (env.NODE_ENV && !["development","test","production"].includes(env.NODE_ENV)) errors.add("NODE_ENV");
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) errors.add("PORT");
  if (env.TRUST_PROXY_HOPS && !/^[0-5]$/.test(env.TRUST_PROXY_HOPS)) errors.add("TRUST_PROXY_HOPS");
  try {
    const url = new URL(env.CORS_ORIGIN);
    if (url.origin !== env.CORS_ORIGIN || !["https:", "http:"].includes(url.protocol) ||
        (env.NODE_ENV === "production" && url.protocol !== "https:")) errors.add("CORS_ORIGIN");
  } catch { errors.add("CORS_ORIGIN"); }
  if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) errors.add("distinct signing keys");
  if (env.NODE_ENV === "production" && !env.DB_NAME?.trim()) errors.add("DB_NAME");
  for (const name of ["ACCESS_TOKEN", "REFRESH_TOKEN"]) {
    if (env.NODE_ENV === "production" && !(env[name + "_SECRET"]?.length >= 32)) errors.add(name + "_SECRET");
    const key = name + "_EXPIRES_IN";
    try {
      const { iat, exp } = jwt.decode(jwt.sign({}, "duration-check", { expiresIn: env[key] }));
      if (!(exp > iat)) errors.add(key);
    } catch { errors.add(key); }
  }
  if (env.STREAMSPHERE_MEDIA_FOLDER && !/^[a-zA-Z0-9_-]{1,80}$/.test(env.STREAMSPHERE_MEDIA_FOLDER)) errors.add("STREAMSPHERE_MEDIA_FOLDER");
  // Reject mismatched modes before connecting. The staging guard and
  // secure cookie settings both depend on the deployment environment.
  if (env.NODE_ENV === "production" && !["staging", "production"].includes(env.APP_ENV)) errors.add("APP_ENV");
  if (["staging", "production"].includes(env.APP_ENV) && env.NODE_ENV !== "production") errors.add("NODE_ENV");
  if (env.APP_ENV === "production") {
    if (env.STAGING_PROXY_SECRET) errors.add("STAGING_PROXY_SECRET");
    if (["streamsphere_dev", "streamsphere_staging"].includes(env.DB_NAME)) errors.add("DB_NAME");
    if (!env.STREAMSPHERE_MEDIA_FOLDER || ["streamsphere_dev", "streamsphere_staging"].includes(env.STREAMSPHERE_MEDIA_FOLDER)) {
      errors.add("STREAMSPHERE_MEDIA_FOLDER");
    }
    if (env.CLOUDINARY_AUTHENTICATED_MEDIA !== "true") errors.add("CLOUDINARY_AUTHENTICATED_MEDIA");
  }
  if (env.APP_ENV === "staging" && env.NODE_ENV === "production") {
    if (env.DB_NAME !== "streamsphere_staging") errors.add("DB_NAME");
    if (!/^[a-zA-Z0-9_-]{32,128}$/.test(env.STAGING_PROXY_SECRET || "")) errors.add("STAGING_PROXY_SECRET");
  }
  return [...errors];
}
