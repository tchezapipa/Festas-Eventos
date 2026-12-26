import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Registra os matchers do jest-dom no expect do Vitest
import '@testing-library/jest-dom/vitest'

// Limpa o DOM após cada teste para não vazar componentes
afterEach(() => {
  cleanup()
})
