import 'dotenv/config'
import { PrismaNeon } from '@prisma/adapter-neon'
import { PrismaClient } from '../src/generated/prisma/client.js'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is required to seed the database.')
}

const adapter = new PrismaNeon({ connectionString })
const prisma = new PrismaClient({ adapter })

const packages = [
  { slug: 'quick-30', name: 'Quick 30', priceKsh: 5, durationSeconds: 1800, description: 'A quick browse', sortOrder: 1 },
  { slug: 'starter-2h', name: 'Starter 2H', priceKsh: 10, durationSeconds: 7200, description: 'Your everyday essentials', sortOrder: 2 },
  { slug: 'standard-6h', name: 'Standard 6H', priceKsh: 15, durationSeconds: 21600, description: 'More time to get things done', sortOrder: 3 },
  { slug: 'half-day', name: 'Half Day', priceKsh: 19, durationSeconds: 43200, description: 'Stay connected all day', sortOrder: 4 },
  { slug: 'daily', name: 'Daily', priceKsh: 30, durationSeconds: 86400, description: 'A full day of fast WiFi', sortOrder: 5 },
  { slug: 'two-days', name: 'Two Days', priceKsh: 50, durationSeconds: 172800, description: 'A little more room to roam', sortOrder: 6 },
  { slug: 'mini-week', name: 'Mini Week', priceKsh: 120, durationSeconds: 345600, description: 'Great for a longer stay', sortOrder: 7 },
  { slug: 'weekly', name: 'Weekly', priceKsh: 150, durationSeconds: 604800, description: 'Your week, uninterrupted', sortOrder: 8 },
  { slug: 'monthly', name: 'Monthly', priceKsh: 600, durationSeconds: 2592000, description: 'Best value for the month', sortOrder: 9 },
]

async function seedPackages() {
  for (const plan of packages) {
    await prisma.internetPackage.upsert({
      where: { slug: plan.slug },
      update: plan,
      create: plan,
    })
  }
}

seedPackages()
  .catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Package seed failed (${errorName}). Check the database URL and permissions.`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
