import { sql } from 'drizzle-orm'
import { db } from '@nuxthub/db'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const clientId = String(config.githubOauth?.clientId ?? '')
  const clientSecret = String(config.githubOauth?.clientSecret ?? '')
  let hasAccount = false
  try {
    const rows = await db.all<{ id: string }>(sql`select id from user limit 1`)
    hasAccount = rows.length > 0
  }
  catch {
    hasAccount = false
  }
  return {
    github: Boolean(clientId && clientSecret),
    hasAccount,
  }
})
