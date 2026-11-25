// Guide me in TokenRocket (0040; kit guide-me, as the Almash site has it): one step file a workflow (flows/*.json). The
// steps name data-guide="..." elements on the live screens; flows.test.ts checks every name is there.
// docs/guide-me-coverage.md lists the coverage.
import type { Flow } from "@almash/kit/guide-me"
import sendProposal from "./flows/tr-send-proposal.json"
import runProject from "./flows/tr-run-project.json"
import clientProposal from "./flows/tr-client-proposal.json"
import clientProject from "./flows/tr-client-project.json"

export const FLOWS: Flow[] = [sendProposal, runProject, clientProposal, clientProject] as Flow[]
