// Local development entry point. On Vercel, index.js is used directly.
import 'dotenv/config'
import app from './index.js'

const port = process.env.PORT || 3000

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`)
})
