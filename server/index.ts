import { createApp } from './app.js'

const runtime = createApp({ production: process.env.NODE_ENV === 'production' })
const port = Number(process.env.PORT ?? 3001)
runtime.http.listen(port, '127.0.0.1', () => console.log(`API: http://127.0.0.1:${port}`))
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void runtime.close().then(() => process.exit(0))
  })
}
