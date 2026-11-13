"use client"

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-lg text-center space-y-6">
        <h1 className="text-3xl font-sans font-extrabold text-white">Something went wrong on our side</h1>
        <p className="text-white/60 font-mono">Nothing you typed is lost if you go back. Try again in a moment.</p>
        <button onClick={reset} className="min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Try again</button>
      </div>
    </main>
  )
}
