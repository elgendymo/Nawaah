'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="max-w-md mx-auto text-center">
            <div className="mb-8">
              <h1 className="text-9xl font-bold text-gray-300">500</h1>
            </div>
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Something went wrong!
              </h2>
              <p className="text-gray-600">
                An unexpected error has occurred.
              </p>
            </div>
            <div className="space-y-4">
              <button
                onClick={() => reset()}
                className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors mr-4"
              >
                Try again
              </button>
              <a
                href="/"
                className="inline-block bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
              >
                Go Back Home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  )
}
