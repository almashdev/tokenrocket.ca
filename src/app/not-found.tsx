import Link from "next/link"

export const metadata = { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-lg text-center space-y-6">
        <p className="text-red-500 font-mono">404</p>
        <h1 className="text-3xl sm:text-4xl font-sans font-extrabold text-white">This page drifted out of orbit</h1>
        <p className="text-white/60 font-mono">The address may be mistyped, or the page has moved.</p>
        <div className="flex flex-wrap gap-3 justify-center font-sans font-semibold">
          <Link href="/" className="min-h-11 inline-flex items-center px-5 rounded-md bg-red-600 hover:bg-red-700 text-white">Go to the home page</Link>
          <Link href="/services" className="min-h-11 inline-flex items-center px-5 rounded-md border border-white/20 text-white hover:bg-white/5">See our services</Link>
        </div>
      </div>
    </main>
  )
}
