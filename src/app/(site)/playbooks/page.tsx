import { PlaybookLibrary, libraryMetadata } from "@/features/playbooks/view"
import { site } from "@/lib/site"

// REQ-033: the playbook library. The address is /playbooks because /guide is already the client guide to working with us.
export const dynamic = "force-dynamic"
export const generateMetadata = libraryMetadata
export default async function Playbooks() {
  return <PlaybookLibrary services={(await site()).services} />
}
