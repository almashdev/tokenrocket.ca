import assert from "node:assert/strict"
import { test } from "node:test"
import type { EmailMessage, SendResult } from "@/lib/email/send"
import { submitContact } from "@/lib/forms"
import { leadUpdateSchema } from "@/lib/leads"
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
