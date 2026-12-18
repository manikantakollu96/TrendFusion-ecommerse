export function PageError({ title = 'Something went wrong', message = 'Please try again.' }: { title?: string; message?: string }) {
  return (
    <section className="mx-auto max-w-xl rounded-xl border bg-card p-6 text-card-foreground" role="alert">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <button className="mt-5 min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground" onClick={() => window.location.reload()}>
        Reload
      </button>
    </section>
  );
}
