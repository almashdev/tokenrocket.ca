import { CtaLink, Kicker } from "../ui"
import { LaunchTrack } from "./launch-track"

// Everything here is visible in the first paint: no part of the hero waits for a script or an animation.
export function HeroSection({ replyPromise }: { replyPromise: string }) {
  return (
    <section id="hero" className="home-hero">
      <div className="home-col">
        <div className="space-y-6">
          <Kicker>Web3 Marketing Agency</Kicker>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-sans font-extrabold text-white leading-[1.1] text-balance">
            Launch Your Crypto Project{" "}<span className="text-red-500">Into Orbit</span>
          </h1>
          <p className="text-base sm:text-xl text-white/75 font-mono max-w-xl leading-relaxed">
            Marketing, community growth, and launch strategy for Web3 projects. No fluff. No guesswork.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <CtaLink href="#contact">Start a Project</CtaLink>
            <CtaLink href="#services" quiet>Explore Services</CtaLink>
          </div>
          <p className="text-sm text-white/70 font-mono">A person replies {replyPromise}. No obligation.</p>
          <div className="pt-6"><LaunchTrack /></div>
        </div>
      </div>
    </section>
  )
}
