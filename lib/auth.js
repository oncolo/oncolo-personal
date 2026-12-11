import crypto from "crypto";
import { cookies } from "next/headers";

const secret = () => process.env.AUTH_SECRET || "dev-secret";
const mac = (payload) => crypto.createHmac("sha256", secret()).update(payload).digest("hex");

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

export const verifyPassword = (password, storedHash) => {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
};

export const sign = (username = "admin") => {
  const exp = String(Date.now() + 6048e5);
  const u = Buffer.from(String(username), "utf8").toString("base64url");
  const payload = `${exp}.${u}`;
  return `${payload}.${mac(payload)}`;
};

export async function getAdmin(req) {
  let v;
  try {
    if (req) {
      v = req.cookies.get("adm")?.value;
    } else {
      const jar = await cookies();
      v = jar.get("adm")?.value;
    }
  } catch {
    return null;
  }
  if (!v) return null;
  const parts = v.split(".");
  if (parts.length !== 3) return null;
  const [exp, u, h] = parts;
  const payload = `${exp}.${u}`;
  if (h !== mac(payload) || Number(exp) <= Date.now()) return null;
  try {
    const username = Buffer.from(u, "base64url").toString("utf8") || "admin";
    return { username };
  } catch {
    return null;
  }
}

export async function isAdmin(req) {
  return Boolean(await getAdmin(req));
}
