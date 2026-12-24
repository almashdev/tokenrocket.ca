import "@almash/kit/data-checks/data-checks.css"
import { readIssues, type DataIssue } from "@almash/kit/data-checks"
import { DataCheckPopup } from "@almash/kit/data-checks/popup"
import { BTN_QUIET, Do, INPUT } from "./ui"

// Data checks (REQ-029, kit data-checks): a warning is put off (Remind me later) or marked correct with the reason; a
// blocking one has to be fixed. The reminder emails the client what to fix, once a day at most.
export type CheckSubject = "client" | "project"
export const subjectOf = (key: string): CheckSubject => (key.startsWith("project_") ? "project" : "client")

export function AnswerForms({ issue, subjectId, back }: { issue: DataIssue; subjectId: string; back: string }) {
  return (<>
    <Do name="data_check_answer" back={back} params={{ key: issue.key, subject_id: subjectId, answer: "later" }}><button className={BTN_QUIET}>Remind me later</button></Do>
    <Do name="data_check_answer" back={back} params={{ key: issue.key, subject_id: subjectId, answer: "correct" }} className="flex flex-wrap items-end gap-2">
      <label className="text-sm font-semibold">Why it is correct<input name="p.reason" required minLength={5} maxLength={300} className={`${INPUT} mt-1 block`} /></label>
      <button className={BTN_QUIET}>It is correct</button>
    </Do>
  </>)
}

export const RemindForm = ({ subject, id, back }: { subject: CheckSubject; id: string; back: string }) =>
  <Do name="data_check_remind" back={back} params={{ id, subject }}><button className={BTN_QUIET}>Email the client what to fix</button></Do>

/** The pop-up on a project's staff page: the project's checks and its client's. */
export function ProjectDataChecks({ issues, projectId, clientId, who }: { issues: unknown; projectId: string; clientId: string; who: string }) {
  const list = readIssues(issues)
  if (!list.length) return null
  const back = `/staff/projects/${projectId}`
  const ids: Record<CheckSubject, string> = { project: projectId, client: clientId }
  const answers = Object.fromEntries(list.map((i) => [i.key, <AnswerForms key={i.key} issue={i} subjectId={ids[subjectOf(i.key)]} back={back} />]))
  return <DataCheckPopup issues={list} who={who} answers={answers}><RemindForm subject="project" id={projectId} back={back} /></DataCheckPopup>
}
