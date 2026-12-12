export function readEnvironment(environment = process.env) {
  const mongoUri = environment.MONGODB_URI?.trim()
  if (!/^mongodb(?:\+srv)?:\/\/[^\s]+$/.test(mongoUri ?? '')) {
    throw new Error('MONGODB_URI must be a MongoDB connection URI.')
  }

  const rawPort = environment.PORT ?? '3000'
  const port = Number(rawPort)
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.')
  }

  return { mongoUri, port }
}
