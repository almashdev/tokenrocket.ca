import { HomeSection } from "./head"

const steps = [
  { title: "Discovery", description: "Deep dive into your project, goals, and target audience." },
  { title: "Strategy", description: "Custom roadmap tailored to your launch timeline." },
  { title: "Execution", description: "Full-stack implementation across all channels." },
  { title: "Scale", description: "Optimize, iterate, and accelerate growth." }
]

export function ProcessSection() {
  return (
    <HomeSection id="process" kicker="How It Works" title="Four Steps." accent="One Trajectory.">
      <ol className="grid gap-5 sm:grid-cols-2 list-none">
        {steps.map((step, i) => (
          <li key={step.title} className="rise flex items-start gap-4">
            <span className="w-12 h-12 shrink-0 rounded-full bg-red-600 grid place-items-center font-sans font-bold text-white" aria-hidden="true">{i + 1}</span>
            <div><h3 className="text-xl font-sans font-bold text-white">{step.title}</h3><p className="mt-1 text-sm text-white/70 font-mono leading-relaxed">{step.description}</p></div>
          </li>))}
      </ol>
      <p className="mt-8 font-mono text-sm text-white/70">See each step, from the first message to the last invoice, in <a href="/how-we-work" className="underline text-white hover:text-red-400">how a project works</a>.</p>
    </HomeSection>
  )
}
