const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// These values have been published in the repository, so anyone could use them
// to sign an admin token. A deployed service refuses them.
const PUBLIC_SECRETS = new Set(["dev-secret", "supersecretjwtkey", "change-this-secret"]);

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  const deployed = Boolean(process.env.RENDER) || process.env.NODE_ENV === "production";

  if (!secret || (deployed && PUBLIC_SECRETS.has(secret))) {
    throw new Error("JWT_SECRET is missing or publicly known. Set a long random value.");
  }

  return secret;
}

function signToken(payload) {
  return jwt.sign(payload, jwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret());
}

async function verifyPassword(rawPassword, storedPassword) {
  if (!rawPassword || !storedPassword) return false;

  if (storedPassword.startsWith("$2a$") || storedPassword.startsWith("$2b$") || storedPassword.startsWith("$2y$")) {
    return bcrypt.compare(rawPassword, storedPassword);
  }

  return rawPassword === storedPassword;
}

module.exports = {
  signToken,
  verifyToken,
  verifyPassword,
};
