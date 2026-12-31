import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function getEncryptionKey(): Buffer {
  const value = process.env.CHAT_SETTINGS_ENCRYPTION_KEY;
  if (!value) throw new Error("Chat settings encryption is not configured on the server.");

  const key = Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("CHAT_SETTINGS_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  return key;
}

export function encryptChatApiKey(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptChatApiKey(value: string): string {
  const [version, encodedIv, encodedTag, encodedData] = value.split(":");
  if (version !== "v1" || !encodedIv || !encodedTag || !encodedData) {
    throw new Error("Stored chat API key has an invalid encrypted format.");
  }

  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(encodedIv, "base64"));
  decipher.setAuthTag(Buffer.from(encodedTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedData, "base64")),
    decipher.final()
  ]).toString("utf8");
}
