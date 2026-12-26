import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Button } from './Button'

describe('Button', () => {
  it('renderiza texto e desativa com loading', () => {
    render(<Button loading>Salvar</Button>)
    const button = screen.getByRole('button', { name: /salvar/i })
    expect(button).toBeDisabled()
    expect(button.getAttribute('aria-busy')).toBe('true')
  })

  it('chama onClick ao ser clicado', () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick}>Clique</Button>)
    fireEvent.click(screen.getByRole('button', { name: /clique/i }))
    expect(handleClick).toHaveBeenCalledTimes(1)
  })
})
