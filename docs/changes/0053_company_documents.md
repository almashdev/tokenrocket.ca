# 0053 company documents

Adds the company documents desk for an Admin at `/admin/company-documents` (REQ-068 parity).

- Tables: `app.company_document` (kind, title, notes, current version, archived) and `app.company_document_version` (numbered, file path, size, SHA-256, note, who added it). RLS on, no grant for any browser role or the service role.
- Door functions, Admin only: `company_documents` (read, the list or one document with its versions), `company_document_add`, `company_document_version_add`, `company_document_set` (change details, archive, restore). They are door-only, so the pinned service list in `db/tests/02_security.sql` is unchanged. Every change is audited.
- Files: `POST /api/admin/company-documents` reads the type from the first bytes (PDF only), caps the size at 20 MB, builds the storage key on the server and stores the file privately. `GET /admin/company-documents/file` serves one version to an Admin.
- Not ported: the multi-signer e-signing of a company text. Clients already sign the statement of work through the esign module. Add signers here only when an owner asks for it.
- Tests: `db/tests/24_company_documents.sql`, `tests/e2e/company-documents.spec.ts`; the page is in the Admin crawl.
