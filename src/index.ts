import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import prescriptionRoutes from './prescription/index.js'
//import database
import db from './db/index.js'

const app = new Hono()

app.route('/api/prescription', prescriptionRoutes)

serve({
  fetch: app.fetch,
  port: 3000
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}`)
})
