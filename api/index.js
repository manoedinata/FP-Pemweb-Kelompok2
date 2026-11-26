import express from 'express'
import healthRouter from './_routes/health.js'

const app = express()

app.use(express.json())

// All routes live under /api so they don't clash with frontend routes
app.use('/api/health', healthRouter)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

export default app
