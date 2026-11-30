import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="py-20 text-center">
      <h1 className="text-3xl font-bold">Seite nicht gefunden</h1>
      <p className="mt-2 text-mist-500">Diese Seite gibt es nicht.</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-ember-500 px-6 py-2.5 font-semibold text-ink-950 hover:bg-ember-400">
        Zur Startseite
      </Link>
    </section>
  );
}
