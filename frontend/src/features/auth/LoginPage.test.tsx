import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SessaoProvider from '../../components/SessaoProvider'
import { ApiError } from '../../lib/api'
import { entrar } from './authApi'
import LoginPage from './LoginPage'

// API simulada: o teste decide se o login dá certo ou errado
vi.mock('./authApi', () => ({ entrar: vi.fn() }))
const entrarSimulado = vi.mocked(entrar)

function renderizarLogin() {
  render(
    <SessaoProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app" element={<p>Painel do workspace</p>} />
        </Routes>
      </MemoryRouter>
    </SessaoProvider>,
  )
}

async function preencherEEnviar() {
  await userEvent.type(screen.getByLabelText('E-mail'), 'vinicius@servicehub.com')
  await userEvent.type(screen.getByLabelText('Senha'), '12345678')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    entrarSimulado.mockReset()
  })

  it('mostra o erro de cada campo sem chamar a API', async () => {
    renderizarLogin()

    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByText('Informe seu e-mail.')).toBeInTheDocument()
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument()
    expect(entrarSimulado).not.toHaveBeenCalled()
  })

  it('entra no painel quando a API aceita o login', async () => {
    entrarSimulado.mockResolvedValue({
      token: 'token-de-teste',
      usuario: { id: 1, nome: 'Vinicius Teles', email: 'vinicius@servicehub.com' },
    })
    renderizarLogin()

    await preencherEEnviar()

    expect(await screen.findByText('Painel do workspace')).toBeInTheDocument()
    expect(entrarSimulado).toHaveBeenCalledWith({ email: 'vinicius@servicehub.com', senha: '12345678' })
  })

  it('mostra a mensagem da API quando o login é recusado', async () => {
    entrarSimulado.mockRejectedValue(new ApiError(401, 'E-mail ou senha incorretos.'))
    renderizarLogin()

    await preencherEEnviar()

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    expect(screen.queryByText('Painel do workspace')).not.toBeInTheDocument()
  })
})
