import { Link } from 'react-router-dom';

export function NotFoundContent({ message = 'Página não encontrada.' }: { message?: string }) {
  return (
    <div className="text-center py-5">
      <h1 className="h3">{message}</h1>
      <p className="text-secondary">Confira o endereço ou procure a música pela busca.</p>
      <Link to="/" className="btn btn-brand">
        Ir para a busca
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return <NotFoundContent />;
}
