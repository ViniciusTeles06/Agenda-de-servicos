import { Link } from 'react-router'
import Logo from './ui/Logo'

/** Mostrada quando o endereco digitado nao existe. */
function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-page px-6 text-center">
      <Logo />
      <div className="flex flex-col gap-2">
        <p className="text-5xl font-semibold text-brand">404</p>
        <h1 className="text-xl font-semibold text-ink">Página não encontrada</h1>
        <p className="max-w-sm text-sm text-muted">
          O endereço que você abriu não existe ou foi removido. Confira o link ou volte para o início.
        </p>
      </div>
      <Link
        to="/"
        className="rounded-md bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Voltar para o início
      </Link>
    </main>
  )
}

export default NotFoundPage
