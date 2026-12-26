export function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message)
  }
  return 'Ocorreu um erro inesperado. Tente novamente.'
}

export function isMissingConfiguration(error: unknown) {
  return error instanceof Error && error.message.includes('Supabase não está configurado')
}
