import { publicPage, servePhoto } from "@/server/personal-page"

// The photo of a live personal page. A page that is taken down stops serving its photo within a minute.
export const dynamic = "force-dynamic"
export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }): Promise<Response> {
  return servePhoto((await publicPage((await params).handle))?.photo_key, "public, max-age=60")
}
