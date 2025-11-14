const express = require('express')
const basicAuth = require('express-basic-auth')
const User = require('./models/User')

const router = express.Router()

router.use(basicAuth({
  users: { [process.env.ADMIN_USER || 'admin']: process.env.ADMIN_PASS || 'password' },
  challenge: true,
}))

// list users (id, googleId, displayName)
router.get('/users', async (req, res) => {
  const users = await User.find({}, { googleId:1, displayName:1, channels:1, _id:1 }).lean()
  res.json(users)
})

// get a single user + channels
router.get('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id).lean()
  if (!user) return res.status(404).json({ error: 'not_found' })
  res.json(user)
})

// list channels across users
router.get('/channels', async (req, res) => {
  const users = await User.find({}, { googleId:1, displayName:1, channels:1 }).lean()
  const rows = []
  for (const u of users){
    for (const c of (u.channels||[])) rows.push({ ownerGoogleId: u.googleId, ownerName: u.displayName, ...c })
  }
  res.json(rows)
})

module.exports = router
