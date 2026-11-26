// Local development entry point. On Vercel, app.js is used directly.
import 'dotenv/config'
import app from './app.js'

const port = process.env.PORT || 3000

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`)
})
