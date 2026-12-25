import { CtaLink } from "../ui"
import { ToolCards } from "@/features/tools/cards"
import { HomeSection } from "./head"

export function AboutSection() {
  return (
    <HomeSection id="about" kicker="About" title="Built for the" accent="Crypto-Native World">
      <div className="space-y-5 text-white/75 font-mono leading-relaxed">
        <p>TokenRocket was founded by a team of crypto-native marketers, community builders, and growth strategists who have been in the trenches since 2017. We{"'"}ve seen bull runs and bear markets, rug pulls and moonshots.</p>
        <p>We know what works because we{"'"}ve done it ourselves. Our approach combines deep Web3 expertise with battle-tested growth frameworks that actually move the needle. No vanity metrics. No empty promises.</p>
        <p>Whether you{"'"}re launching a new token, building a DeFi protocol, or scaling an NFT project, we bring the same intensity and attention to detail that we{"'"}d want for our own launches.</p>
      </div>
      <CtaLink href="#contact">Work With Us</CtaLink>
      <div className="space-y-4 pt-4" id="tools">
        <h3 className="text-xl font-sans font-bold text-white">Not ready to talk yet? Plan it yourself, free</h3>
        <ToolCards level="h3" compact />
      </div>
    </HomeSection>
  )
}
