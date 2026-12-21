import crypto from "crypto";

function getSecret(): Buffer {
  const secret = process.env.OTP_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("OTP_SECRET must be set and at least 16 characters long");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(email: string, purpose: string, otp: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`${email.toLowerCase()}:${purpose}:${otp}`)
    .digest("hex");
}

export function verifyOtpHash(
  email: string,
  purpose: string,
  otp: string,
  storedHash: string
): boolean {
  const candidate = hashOtp(email, purpose, otp);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function encryptText(plainText: string): string {
  const key = getSecret();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptText(payload: string): string {
  const key = getSecret();
  const [ivHex, tagHex, dataHex] = payload.split(":");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Invalid encrypted payload");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function hmacSha256(value: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(value.trim().toLowerCase())
    .digest("hex");
}

export function hashCustomerOrderDetails(details: {
  fullName: string;
  mobile: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
}): string {
  const canonical = [
    details.fullName,
    details.mobile,
    details.addressLine,
    details.city,
    details.state,
    details.pincode,
  ]
    .map((part) => part.trim().toLowerCase())
    .join("|");
  return hmacSha256(canonical);
}
