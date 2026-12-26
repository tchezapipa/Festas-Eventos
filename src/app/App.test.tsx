import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import { AppProviders } from './providers'

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(
    <AppProviders>
      <App />
    </AppProviders>,
  )
}

describe('App routing', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/')
  })

  it('renderiza a landing pública com navegação', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1, name: /boa plataforma/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /navegação principal/i })).toBeInTheDocument()
  })

  it('renderiza a página para fornecedores', () => {
    renderAt('/para-fornecedores')
    expect(screen.getByRole('heading', { level: 1, name: /abra a sua operação/i })).toBeInTheDocument()
  })
})
