const mongoose = require('mongoose')
const { Schema } = mongoose
const { decrypt } = require('../utils/crypto')

const ChannelSchema = new Schema({
  channelId: { type: String, required: true },
  title: String,
  metadata: Schema.Types.Mixed,
})

const UserSchema = new Schema({
  googleId: { type: String, required: true, index: true, unique: true },
  displayName: String,
  emails: [Schema.Types.Mixed],
  accessToken: String,
  // encrypted refresh token storage
  refreshTokenEncrypted: String,
  tokenExpiry: Date,
  channels: [ChannelSchema],
}, { timestamps: true })

// virtual to get decrypted refresh token
UserSchema.virtual('refreshToken').get(function(){
  if (!this.refreshTokenEncrypted) return null
  try { return decrypt(this.refreshTokenEncrypted) } catch(e){ return null }
})

module.exports = mongoose.model('User', UserSchema)
