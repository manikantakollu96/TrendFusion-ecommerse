export function RoutePlaceholder({ title, audience = 'This route is ready for its feature phase.' }: { title: string; audience?: string }) {
  return (
    <section className="rounded-xl border border-dashed bg-card px-5 py-8 text-card-foreground sm:px-8" aria-labelledby="route-title">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Frontend foundation</p>
      <h1 id="route-title" className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{audience}</p>
    </section>
  );
}
