export function notFound(_request, response) {
  response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } })
}

export function errorHandler(_error, _request, response, next) {
  if (response.headersSent) {
    return next(new Error('Request failed after headers were sent.'))
  }

  console.error('SupportFlow request failed.')
  return response
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } })
}
