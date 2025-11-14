const crypto = require('crypto')

// Use a 32-byte key (AES-256). Store this in env as base64 or use a secrets manager.
const KEY_BASE64 = process.env.ENCRYPTION_KEY_BASE64 || ''
if (!KEY_BASE64) console.warn('ENCRYPTION_KEY_BASE64 not set — refresh tokens will NOT be encrypted!')
const KEY = KEY_BASE64 ? Buffer.from(KEY_BASE64, 'base64') : null

function encrypt(plaintext) {
  if (!KEY) return plaintext // fallback (dev)
  const iv = crypto.randomBytes(12) // 96-bit nonce for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  // return base64 string containing iv:tag:ciphertext
  return Buffer.concat([iv, tag, encrypted]).toString('base64')
}

function decrypt(encryptedB64) {
  if (!KEY) return encryptedB64
  const data = Buffer.from(encryptedB64, 'base64')
  const iv = data.slice(0, 12)
  const tag = data.slice(12, 28)
  const ciphertext = data.slice(28)
  const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return decrypted.toString('utf8')
}

module.exports = { encrypt, decrypt }
