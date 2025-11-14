require('dotenv').config()
const express = require('express')
const session = require('cookie-session')
const passport = require('passport')
const GoogleStrategy = require('passport-google-oauth20').Strategy
const mongoose = require('mongoose')
const User = require('./models/User')
const { google } = require('googleapis')
const bs58 = require('bs58')
const nacl = require('tweetnacl')
const cron = require('node-cron')
const axios = require('axios')
const { encrypt } = require('./utils/crypto')

const app = express()
app.use(express.json())

// MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/channel_marketplace', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB error', err))

// Session
const keys = (process.env.SESSION_KEYS || 'devkey').split(',')
app.use(session({ name: 'session', keys, maxAge: 24 * 60 * 60 * 1000 }))

// Passport
passport.serializeUser((user, done) => done(null, user._id))
passport.deserializeUser(async (id, done) => {
  try{
    const user = await User.findById(id)
    done(null, user)
  }catch(e){ done(e) }
})

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3001/auth/google/callback',
  accessType: 'offline',
  scope: ['profile','email','https://www.googleapis.com/auth/youtube.readonly'],
}, async (accessToken, refreshToken, profile, cb) => {
  try{
    // find or create user
    let user = await User.findOne({ googleId: profile.id })
    if (!user) {
      user = new User({ googleId: profile.id, displayName: profile.displayName, emails: profile.emails })
    }
    user.accessToken = accessToken
    if (refreshToken) user.refreshTokenEncrypted = encrypt(refreshToken)
    await user.save()
    return cb(null, user)
  }catch(err){
    return cb(err)
  }
}))

app.use(passport.initialize())
app.use(passport.session())

// Routes
app.get('/auth/google', passport.authenticate('google', { scope: ['profile','email','https://www.googleapis.com/auth/youtube.readonly'], accessType: 'offline', prompt: 'consent' }))

app.get('/auth/google/callback', passport.authenticate('google', { failureRedirect: '/auth/failure' }), (req, res) => {
  res.redirect(process.env.FRONTEND_URL || 'http://localhost:3000')
})

app.get('/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'not_authenticated' })
  res.json({ id: req.user._id, googleId: req.user.googleId, displayName: req.user.displayName, channels: req.user.channels })
})

// Helper to refresh access token
async function refreshAccessToken(user){
  const refreshToken = user.refreshToken // virtual, decrypted
  if (!refreshToken) throw new Error('no_refresh_token')
  const oauth2Client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)
  oauth2Client.setCredentials({ refresh_token: refreshToken })
  const r = await oauth2Client.getAccessToken()
  user.accessToken = r.token || user.accessToken
  await user.save()
  return r
}

// Fetch channel metrics for a channelId (public stats)
app.get('/channel/metrics', async (req, res) => {
  const channelId = req.query.channelId
  if (!channelId) return res.status(400).json({ error: 'channelId required' })

  try{
    const youtube = google.youtube({ version: 'v3', auth: process.env.YOUTUBE_API_KEY })
    const resp = await youtube.channels.list({ part: 'statistics,snippet', id: channelId })
    if (!resp.data.items || resp.data.items.length === 0) return res.status(404).json({ error: 'channel_not_found' })
    const item = resp.data.items[0]
    const metrics = { channelId: item.id, title: item.snippet.title, subscribers: item.statistics.subscriberCount, views: item.statistics.viewCount, videos: item.statistics.videoCount }
    return res.json(metrics)
  }catch(e){
    console.error(e)
    return res.status(500).json({ error: e.message })
  }
})

// Endpoint that verifies the logged-in user actually owns a given channel ID
app.post('/channel/verify_ownership', async (req, res) => {
  // expects { channelId }
  if (!req.user) return res.status(401).json({ error: 'not_authenticated' })
  const channelId = req.body.channelId
  if (!channelId) return res.status(400).json({ error: 'channelId required' })

  try{
    // Use the user's access token to call youtube.channels.list?part=id&mine=true
    const oauth2Client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)
    oauth2Client.setCredentials({ access_token: req.user.accessToken, refresh_token: req.user.refreshToken })
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client })
    const resp = await youtube.channels.list({ part: 'id', mine: true })
    const found = resp.data.items && resp.data.items.some(i => i.id === channelId)
    return res.json({ ownsChannel: !!found })
  }catch(e){
    console.error(e)
    return res.status(500).json({ error: e.message })
  }
})

// Attestation signing endpoint: signs metric payloads
const SERVER_SECRET = process.env.SERVER_SECRET_BASE58
let serverSk = null
if (SERVER_SECRET) serverSk = bs58.decode(SERVER_SECRET)

app.post('/attest', async (req, res) => {
  if (!serverSk) return res.status(500).json({ error: 'server_key_missing' })
  const payload = req.body // expect { channelId, metric, value, ts }
  const payloadStr = JSON.stringify(payload)
  const sig = nacl.sign.detached(Buffer.from(payloadStr), serverSk)
  return res.json({ payload, signature: bs58.encode(sig) })
})

// Periodic fetcher: poll channels stored in DB and update metrics history
cron.schedule('*/5 * * * *', async () => {
  // every 5 minutes (demo)
  try{
    const users = await User.find({})
    const youtube = google.youtube({ version: 'v3', auth: process.env.YOUTUBE_API_KEY })
    for (const u of users){
      for (const ch of (u.channels||[])){
        const resp = await youtube.channels.list({ part: 'statistics,snippet', id: ch.channelId })
        if (!resp.data.items || resp.data.items.length === 0) continue
        const item = resp.data.items[0]
        ch.metadata = ch.metadata || {}
        ch.metadata.lastFetched = new Date()
        ch.metadata.subscribers = item.statistics.subscriberCount
        ch.metadata.views = item.statistics.viewCount
        await u.save()
      }
    }
  }catch(e){ console.error('cron error', e) }
})

// admin routes (mounted later)
const adminRouter = require('./admin')
app.use('/admin', adminRouter)

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log('Backend listening on', PORT))
