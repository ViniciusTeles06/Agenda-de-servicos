import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Pagination from './Pagination'

describe('Pagination', () => {
  it('avisa a próxima página quando o usuário clica em "Próxima página"', async () => {
    const aoMudar = vi.fn()
    render(<Pagination page={0} totalPages={3} totalItems={30} pageSize={10} onChange={aoMudar} />)

    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }))

    expect(aoMudar).toHaveBeenCalledWith(1)
  })

  it('desativa "Página anterior" na primeira página', () => {
    render(<Pagination page={0} totalPages={3} totalItems={30} pageSize={10} onChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
  })
})
