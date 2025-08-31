'use client';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="h-screen flex flex-col items-center justify-center gap-4 p-4 text-center">
        <h2 className="text-xl font-semibold">Something went wrong</h2>
        <p className="text-sm text-gray-600">{error.message}</p>
        <div className="flex gap-4 mt-4">
          <button className="btn" onClick={() => reset()}>Retry</button>
          <a className="btn-outline" href="/">Home</a>
        </div>
      </body>
    </html>
  );
}
