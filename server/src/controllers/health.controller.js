export function getLiveness(_request, response) {
  response.set('Cache-Control', 'no-store').json({ status: 'alive' })
}

export function createReadinessHandler(checkReadiness) {
  return async function getReadiness(_request, response) {
    const ready = await checkReadiness()
    response
      .set('Cache-Control', 'no-store')
      .status(ready ? 200 : 503)
      .json({ status: ready ? 'ready' : 'unavailable' })
  }
}
