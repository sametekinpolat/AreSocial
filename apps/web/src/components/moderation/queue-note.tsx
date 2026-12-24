/** Under a report list that holds only part of the queue (#410). */
export function QueueNote({ shown, total, pending }: { shown: number; total: number; pending: boolean }) {
  if (shown === 0 || shown >= total) return null;
  return (
    <p className="text-center text-sm text-fg-muted">
      {pending ? `Showing ${shown} of ${total}. The next ones appear as you handle these.` : `Showing the newest ${shown} of ${total}.`}
    </p>
  );
}
