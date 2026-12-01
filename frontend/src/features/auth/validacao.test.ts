import { describe, expect, it } from 'vitest'
import { validarEmail } from './validacao'

describe('validarEmail', () => {
  it('pede o e-mail quando o campo está vazio', () => {
    expect(validarEmail('   ')).toBe('Informe seu e-mail.')
  })

  it('recusa e-mail sem formato válido', () => {
    expect(validarEmail('vinicius@')).toBe('Digite um e-mail válido, como voce@empresa.com.')
  })

  it('aceita um e-mail válido', () => {
    expect(validarEmail('vinicius@servicehub.com')).toBeUndefined()
  })
})
