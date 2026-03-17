import { NextResponse } from "next/server"
import { Resend } from "resend"

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(request: Request) {
  const body = await request.json()
  const { name, email, projectName, projectStage, budget, timeline, message } = body

  try {
    await resend.emails.send({
      from: "TokenRocket Contact <noreply@tokenrocket.ca>",
      to: "owner@tokenrocket.ca",
      replyTo: email,
      subject: `New project inquiry: ${projectName}`,
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        `Project: ${projectName}`,
        `Stage: ${projectStage}`,
        `Budget: ${budget}`,
        `Timeline: ${timeline}`,
        ``,
        message,
      ].join("\n"),
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("Email send error:", err)
    return NextResponse.json({ ok: false, error: "Failed to send" }, { status: 500 })
  }
}
