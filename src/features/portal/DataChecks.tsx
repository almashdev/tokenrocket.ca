import "@almash/kit/data-checks/data-checks.css"
import { readIssues, type DataIssue } from "@almash/kit/data-checks"
import { DataCheckPopup } from "@almash/kit/data-checks/popup"
import { BTN, BTN_QUIET, Do } from "./ui"

// Data checks (REQ-029, kit data-checks): a warning is put off (Remind me later) or marked correct with the reason; a
// blocking one has to be fixed. The reminder emails the client what to fix, once a day at most. The kit pop-up is a light
// card, so its own inputs use dark text.
export type CheckSubject = "client" | "project"
export const subjectOf = (key: string): CheckSubject => (key.startsWith("project_") ? "project" : "client")
const LIGHT_INPUT = "min-h-10 px-3 rounded-md border border-slate-300 bg-white text-slate-900 text-sm w-64 max-w-full"

export function AnswerForms({ issue, subjectId, back, dark }: { issue: DataIssue; subjectId: string; back: string; dark?: boolean }) {
  return (<>
    <Do name="data_check_answer" back={back} params={{ key: issue.key, subject_id: subjectId, answer: "later" }}><button className={dark ? BTN_QUIET : BTN}>Remind me later</button></Do>
    <Do name="data_check_answer" back={back} params={{ key: issue.key, subject_id: subjectId, answer: "correct" }} className="flex flex-wrap items-end gap-2">
      <label className="text-sm font-semibold">Why it is correct<input name="p.reason" required minLength={5} maxLength={300} className={dark ? "block mt-1 min-h-10 px-3 rounded-md bg-white/5 border border-white/15 text-white text-sm w-64 max-w-full" : `block mt-1 ${LIGHT_INPUT}`} /></label>
      <button className={dark ? BTN_QUIET : BTN}>It is correct</button>
    </Do>
  </>)
}

export const RemindForm = ({ subject, id, back, dark }: { subject: CheckSubject; id: string; back: string; dark?: boolean }) =>
  <Do name="data_check_remind" back={back} params={{ id, subject }}><button className={dark ? BTN_QUIET : BTN}>Email the client what to fix</button></Do>

/** The pop-up on a project's staff page: the project's checks and its client's. */
export function ProjectDataChecks({ issues, projectId, clientId, who }: { issues: unknown; projectId: string; clientId: string; who: string }) {
  const list = readIssues(issues)
  if (!list.length) return null
  const back = `/staff/projects/${projectId}`
  const ids: Record<CheckSubject, string> = { project: projectId, client: clientId }
  const answers = Object.fromEntries(list.map((i) => [i.key, <AnswerForms key={i.key} issue={i} subjectId={ids[subjectOf(i.key)]} back={back} />]))
  return <DataCheckPopup issues={list} who={who} answers={answers}><RemindForm subject="project" id={projectId} back={back} /></DataCheckPopup>
}
