/** Shown while a signed-in page loads its data. */
export default function Loading() {
  return (
    <div className="grid gap-[22px]" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 animate-pulse rounded-sm bg-surface-2" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded-sm bg-surface-2" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-[18px]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-56 animate-pulse rounded-md border border-line bg-surface" />
        ))}
      </div>
    </div>
  );
}
