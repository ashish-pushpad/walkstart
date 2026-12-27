const { spawn, spawnSync } = require("node:child_process")
const { randomBytes } = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")

require("dotenv").config({ path: path.join(__dirname, ".env") })

const dataDir = process.env.DATA_DIR || path.join(__dirname, "data")
fs.mkdirSync(dataDir, { recursive: true })

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${path.join(dataDir, "walkstart.db").replace(/\\/g, "/")}`
}

if (!process.env.JWT_SECRET) {
  const secretPath = path.join(dataDir, ".jwt-secret")
  if (!fs.existsSync(secretPath)) fs.writeFileSync(secretPath, randomBytes(32).toString("hex"), { mode: 0o600 })
  process.env.JWT_SECRET = fs.readFileSync(secretPath, "utf8")
}

function runNode(args) {
  const result = spawnSync(process.execPath, args, { cwd: __dirname, env: process.env, stdio: "inherit" })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}

async function start() {
  runNode([require.resolve("prisma/build/index.js"), "migrate", "deploy"])

  const { PrismaClient } = require("@prisma/client")
  const prisma = new PrismaClient()
  const userCount = await prisma.user.count()
  await prisma.$disconnect()

  if (userCount === 0) runNode([path.join(__dirname, "dist/prisma/seed.js")])

  const server = spawn(process.execPath, [path.join(__dirname, "dist/src/server.js")], {
    cwd: __dirname,
    env: process.env,
    stdio: "inherit",
  })
  server.on("exit", (code) => process.exit(code === null ? 1 : code))
}

start().catch((error) => {
  console.error("Unable to start Walkstart:", error)
  process.exit(1)
})
