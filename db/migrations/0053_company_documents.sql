-- 0053 REQ-068 parity: company documents desk (an Admin keeps the company's own PDFs, such as the terms of work, insurance or
-- registration papers) with a numbered version history and an archive.
-- ported in part from the reference build's company documents desk (5060_r50_company_documents): the library, the version history and the archive.
-- The multi-signer e-signing part is not ported: clients already sign the statement of work through the esign module (docs/changes/0053_company_documents.md).
create function pg_temp.patch_fn(p_sig regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_sig);
begin
  if position(p_old in d) = 0 then raise exception 'the text to change was not found in %: %', p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $$;

create table app.company_document (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('terms', 'policy', 'insurance', 'registration', 'contract', 'other')),
  title           text not null check (length(btrim(title)) between 2 and 160),
  notes           text check (notes is null or length(notes) <= 1000),
  current_version integer not null default 0,
  archived_at     timestamptz,
  created_by      uuid references app.staff (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index company_document_created_by on app.company_document (created_by);
create index company_document_listing on app.company_document (archived_at, created_at desc);

create table app.company_document_version (
  id          uuid primary key default gen_random_uuid(),
  document_id uuid not null references app.company_document (id) on delete cascade,
  version     integer not null check (version >= 1),
  file_path   text not null check (file_path ~ '^company-documents/[0-9a-f-]{36}\.pdf$'),
  bytes       integer not null check (bytes between 8 and 20971520),
  sha256      text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  note        text check (note is null or length(note) <= 500),
  uploaded_by uuid references app.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (document_id, version)
);
create index company_document_version_uploaded_by on app.company_document_version (uploaded_by);

do $$ declare t text; begin
  foreach t in array array['company_document', 'company_document_version'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- the list, or one document with every version (admin_read:company_documents; p.id for one)
create function app.d_company_documents(p jsonb) returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare d app.company_document;
begin
  if app.my_role() <> 'admin' then raise exception 'Company documents are for an Admin.' using errcode = '42501'; end if;
  if nullif(p ->> 'id', '') is not null then
    select * into d from app.company_document where id = (p ->> 'id')::uuid;
    if not found then raise exception 'That document was not found.' using errcode = 'P0002'; end if;
    return jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'notes', d.notes, 'current_version', d.current_version, 'archived_at', d.archived_at, 'created_at', d.created_at,
      'versions', coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'file_path', v.file_path, 'bytes', v.bytes, 'sha256', v.sha256, 'note', v.note,
        'uploaded_by', (select s.name from app.staff s where s.id = v.uploaded_by), 'created_at', v.created_at) order by v.version desc)
        from app.company_document_version v where v.document_id = d.id), '[]'));
  end if;
  return jsonb_build_object('documents', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'title', c.title, 'current_version', c.current_version,
      'archived_at', c.archived_at, 'updated_at', coalesce((select max(v.created_at) from app.company_document_version v where v.document_id = c.id), c.created_at)) order by c.created_at desc)
    from app.company_document c where coalesce((p ->> 'archived')::boolean, false) or c.archived_at is null), '[]'));
end $$;

-- a new document with its first PDF (admin_do:company_document_add): kind, title, notes, file_path, bytes, sha256
create function app.d_company_document_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id uuid;
begin
  if app.my_role() <> 'admin' then raise exception 'Company documents are for an Admin.' using errcode = '42501'; end if;
  if coalesce(btrim(p ->> 'title'), '') = '' then raise exception 'Give the document a title.'; end if;
  insert into app.company_document (kind, title, notes, current_version, created_by)
  values (coalesce(nullif(p ->> 'kind', ''), 'other'), btrim(p ->> 'title'), nullif(left(btrim(coalesce(p ->> 'notes', '')), 1000), ''), 1, app.me()) returning id into v_id;
  insert into app.company_document_version (document_id, version, file_path, bytes, sha256, note, uploaded_by)
  values (v_id, 1, p ->> 'file_path', (p ->> 'bytes')::int, p ->> 'sha256', 'First version', app.me());
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'company_document_add', v_id::text, jsonb_build_object('kind', coalesce(nullif(p ->> 'kind', ''), 'other')));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- a new version of a document (admin_do:company_document_version_add): id, file_path, bytes, sha256, note
create function app.d_company_document_version_add(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare d app.company_document; v_next integer;
begin
  if app.my_role() <> 'admin' then raise exception 'Company documents are for an Admin.' using errcode = '42501'; end if;
  select * into d from app.company_document where id = (p ->> 'id')::uuid for update;
  if not found then raise exception 'That document was not found.' using errcode = 'P0002'; end if;
  if d.archived_at is not null then raise exception 'This document is archived. Restore it before adding a version.'; end if;
  v_next := d.current_version + 1;
  insert into app.company_document_version (document_id, version, file_path, bytes, sha256, note, uploaded_by)
  values (d.id, v_next, p ->> 'file_path', (p ->> 'bytes')::int, p ->> 'sha256', nullif(left(btrim(coalesce(p ->> 'note', '')), 500), ''), app.me());
  update app.company_document set current_version = v_next where id = d.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, 'company_document_version', d.id::text, jsonb_build_object('version', v_next));
  return jsonb_build_object('ok', true, 'version', v_next);
end $$;

-- change the wording of a document, or archive or restore it (admin_do:company_document_set): id, title, kind, notes, archived
create function app.d_company_document_set(p jsonb) returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare d app.company_document; v_arch boolean := (p ->> 'archived')::boolean;
begin
  if app.my_role() <> 'admin' then raise exception 'Company documents are for an Admin.' using errcode = '42501'; end if;
  select * into d from app.company_document where id = (p ->> 'id')::uuid for update;
  if not found then raise exception 'That document was not found.' using errcode = 'P0002'; end if;
  update app.company_document set
    title = coalesce(nullif(btrim(p ->> 'title'), ''), title),
    kind = coalesce(nullif(p ->> 'kind', ''), kind),
    notes = case when p ? 'notes' then nullif(left(btrim(coalesce(p ->> 'notes', '')), 1000), '') else notes end,
    archived_at = case when v_arch is null then archived_at when v_arch then coalesce(archived_at, now()) else null end
  where id = d.id;
  insert into app.audit_log (actor, action, subject, detail) values (app.me()::text, case when v_arch is true then 'company_document_archive' when v_arch is false then 'company_document_restore' else 'company_document_edit' end, d.id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

select pg_temp.patch_fn('app.door_route(uuid, text, boolean, text, text, jsonb)'::regprocedure,
  $o$    when 'staff_do:task_add' then return app.d_task_add(p);$o$,
  $n$    when 'staff_do:task_add' then return app.d_task_add(p);
    when 'admin_read:company_documents' then return app.d_company_documents(p);
    when 'admin_do:company_document_add' then return app.d_company_document_add(p);
    when 'admin_do:company_document_version_add' then return app.d_company_document_version_add(p);
    when 'admin_do:company_document_set' then return app.d_company_document_set(p);$n$);

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app'
           and p.proname in ('d_company_documents', 'd_company_document_add', 'd_company_document_version_add', 'd_company_document_set') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
end $$;

update app.schema_marker set version = 53, applied_at = now();
