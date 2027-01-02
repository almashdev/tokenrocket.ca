import Link from "next/link"
import { serviceLinks, servicesHeading, type ServiceRef } from "./services"

/** The list bar of a search page: every published service, linked (REQ-012, REQ-043). */
export const ServiceBar = ({ services }: { services: readonly ServiceRef[] }) => services.length === 0 ? null : (
  <section aria-labelledby="all-services" className="space-y-3 no-print">
    <h2 id="all-services" className="text-lg font-sans font-bold text-white">{servicesHeading(services)}</h2>
    <ul className="flex flex-wrap gap-3">{serviceLinks(services).map((x) => <li key={x.href}><Link href={x.href} className="inline-flex items-center min-h-11 px-4 py-2 rounded-full border border-white/10 text-sm font-mono text-white/80 hover:border-red-600/40 hover:text-white">{x.label}</Link></li>)}</ul>
  </section>
)
