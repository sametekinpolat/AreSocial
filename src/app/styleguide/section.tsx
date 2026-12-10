/** Heading + content block used by every styleguide page. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold">{title}</h2>
        {description && <p className="max-w-prose text-fg-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
