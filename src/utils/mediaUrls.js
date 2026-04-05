export const toAbsoluteUrl = (req, value) => {
  if (!value || typeof value !== "string") return value || null;
  if (value.startsWith("http")) return value;
  if (value.includes("{}")) return null;

  const baseUrl = `${req.protocol}://${req.get("host")}`;
  return value.startsWith("/") ? `${baseUrl}${value}` : `${baseUrl}/${value}`;
};

export const normalizeUserMedia = (req, user) => {
  if (!user) return user;

  const plain = typeof user.toObject === "function" ? user.toObject() : user;

  return {
    ...plain,
    profilePicture: toAbsoluteUrl(req, plain.profilePicture),
    coverPicture: toAbsoluteUrl(req, plain.coverPicture),
    videoBio: toAbsoluteUrl(req, plain.videoBio),
    cv: toAbsoluteUrl(req, plain.cv),
  };
};
