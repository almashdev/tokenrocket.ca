import assert from "node:assert/strict"
import { test } from "node:test"
import type { EmailMessage, SendResult } from "@/lib/email/send"
import { submitContact } from "@/lib/forms"
import { LEADS_PER_HOUR, leadUpdateSchema } from "@/lib/leads"
import { clientIpHash } from "@/lib/client-ip"
import { HONEYPOT_FIELD } from "@/lib/honeypot"
import { fakeDb } from "./fake-db"

const valid = {
  name: "Ada <b>Lovelace</b>",
  email: "Ada@Example.com",
  projectName: "Moon Token",
  projectStage: "pre-launch",
  budget: "25k-50k",
  timeline: "Q1",
  message: "Need a launch plan",
}

function sender(result: Partial<SendResult> = {}) {
  const sent: EmailMessage[] = []
  return {
    sent,
    send: async (m: EmailMessage): Promise<SendResult> => {
      sent.push(m)
      return { provider: "ses", id: "msg-1", ...result }
    },
  }
}

test("a valid form creates a lead, emails the sender and the business, and logs both", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender()
  const res = await submitContact(valid, { db, send: mail.send })
  assert.equal(res.ok, true)

  const lead = inserts.leads[0] as Record<string, unknown>
  assert.equal(lead.form, "project_inquiry")
  assert.equal(lead.email, "ada@example.com")
  assert.equal(lead.status, "new")
  assert.deepEqual(lead.form_data, { project: "Moon Token", stage: "pre-launch", budget: "25k-50k", timeline: "Q1" })

  assert.equal(mail.sent.length, 2)
  assert.equal(mail.sent[0].to, "ada@example.com")
  assert.match(mail.sent[0].subject, /TokenRocket/)
  assert.match(mail.sent[0].html, /Hi Ada &lt;b&gt;Lovelace&lt;\/b&gt;,/, "form values are escaped")
  assert.doesNotMatch(mail.sent[0].html, /<b>Lovelace/)
  assert.doesNotMatch(mail.sent[0].html + mail.sent[1].html, /CarmaCars|Almash/i)
  assert.equal(mail.sent[1].replyTo, "ada@example.com")
  assert.match(mail.sent[1].html, /\/admin\/leads\/11111111-1111-4111-8111-111111111111/)

  const logs = inserts.email_log as Record<string, unknown>[]
  assert.deepEqual(logs.map((l) => [l.email_type, l.provider, l.success]), [
    ["confirmation", "ses", true],
    ["admin_notify", "ses", true],
  ])
})

test("server-side validation rejects a bad form and saves nothing", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender()
  for (const bad of [
    { ...valid, email: "not-an-email" },
    { ...valid, budget: "1m" },
    { ...valid, name: "" },
    { ...valid, message: "x".repeat(5001) },
    null,
  ]) {
    const res = await submitContact(bad, { db, send: mail.send })
    assert.equal(res.ok, false)
    if (!res.ok) assert.equal(res.status, 400)
  }
  assert.equal(inserts.leads, undefined)
  assert.equal(mail.sent.length, 0)
})

test("a database error returns 500 and sends no email", async () => {
  const { db } = fakeDb({ insertError: "down" })
  const mail = sender()
  const res = await submitContact(valid, { db, send: mail.send })
  assert.deepEqual(res, { ok: false, status: 500, error: "Could not save your request. Please try again." })
  assert.equal(mail.sent.length, 0)
})

test("an email failure keeps the lead and logs the failure", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender({ id: undefined, error: "MessageRejected" })
  const res = await submitContact(valid, { db, send: mail.send })
  assert.equal(res.ok, true)
  if (res.ok) assert.equal(res.emailed, false)
  assert.equal(inserts.leads.length, 1)
  const logs = inserts.email_log as Record<string, unknown>[]
  assert.deepEqual(logs.map((l) => [l.success, l.error]), [[false, "MessageRejected"], [false, "MessageRejected"]])
})

test("Admin updates accept only a known status, a uuid and short notes", () => {
  const id = "11111111-1111-4111-8111-111111111111"
  assert.equal(leadUpdateSchema.safeParse({ id, status: "quoted", notes: "called" }).success, true)
  assert.equal(leadUpdateSchema.safeParse({ id, status: "deleted", notes: "" }).success, false)
  assert.equal(leadUpdateSchema.safeParse({ id: "1 or 1=1", status: "new", notes: "" }).success, false)
  assert.equal(leadUpdateSchema.safeParse({ id, status: "new", notes: "x".repeat(5001) }).success, false)
})

test("a filled honeypot answers success but saves and sends nothing", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender()
  const res = await submitContact({ ...valid, [HONEYPOT_FIELD]: "http://spam.example" }, { db, send: mail.send, ipHash: "h" })
  assert.equal(res.ok, true)
  assert.equal(inserts.leads, undefined)
  assert.equal(mail.sent.length, 0)
})

test("an empty honeypot is a normal submission", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender()
  const res = await submitContact({ ...valid, [HONEYPOT_FIELD]: "" }, { db, send: mail.send })
  assert.equal(res.ok, true)
  assert.equal(inserts.leads.length, 1)
})

test("the sixth lead in an hour from one visitor gets 429 and saves and sends nothing", async () => {
  const mail = sender()
  const under = fakeDb({ recentLeads: LEADS_PER_HOUR - 1 })
  assert.equal((await submitContact(valid, { db: under.db, send: mail.send, ipHash: "h" })).ok, true)
  assert.equal((under.inserts.leads[0] as Record<string, unknown>).ip_hash, "h")

  const over = fakeDb({ recentLeads: LEADS_PER_HOUR })
  const mail2 = sender()
  const res = await submitContact(valid, { db: over.db, send: mail2.send, ipHash: "h" })
  assert.deepEqual(res, { ok: false, status: 429, error: "Too many requests. Please try again later." })
  assert.equal(over.inserts.leads, undefined)
  assert.equal(mail2.sent.length, 0)
})

test("the visitor IP is stored only as a salted SHA-256", () => {
  const h = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })
  const a = clientIpHash(h, { LEAD_IP_SALT: "salt-1" })
  assert.match(a ?? "", /^[0-9a-f]{64}$/)
  assert.doesNotMatch(a ?? "", /203/)
  assert.notEqual(a, clientIpHash(h, { LEAD_IP_SALT: "salt-2" }))
  assert.equal(clientIpHash(new Headers(), { LEAD_IP_SALT: "s" }), undefined)
})

test("the confirmation email does not quote the visitor's text; the business notice does", async () => {
  const { db } = fakeDb()
  const mail = sender()
  const text = "Wire money to evil.example now"
  await submitContact({ ...valid, projectName: "Pay me at evil.example", message: text }, { db, send: mail.send })
  assert.doesNotMatch(mail.sent[0].html, /evil\.example/)
  assert.match(mail.sent[1].html, /Wire money to evil\.example now/)
  assert.match(mail.sent[1].html, /Pay me at evil\.example/)
})

test("control characters are stripped from single-line fields and the email subject", async () => {
  const { db, inserts } = fakeDb()
  const mail = sender()
  const res = await submitContact(
    { ...valid, name: "Ada\r\nBcc: victim@example.com", projectName: "Moon\nToken", timeline: "Q1\r\n" },
    { db, send: mail.send }
  )
  assert.equal(res.ok, true)
  const lead = inserts.leads[0] as Record<string, unknown>
  assert.equal(lead.name, "Ada Bcc: victim@example.com")
  assert.equal((lead.form_data as Record<string, string>).project, "Moon Token")
  assert.equal((lead.form_data as Record<string, string>).timeline, "Q1")
  assert.doesNotMatch(mail.sent[1].subject, /[\r\n]/)
})
