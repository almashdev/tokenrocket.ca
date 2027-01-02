-- Function grants are pinned: adding a callable function is a visible decision in this file.
select test.suite('security');
select test.eq('every SECURITY DEFINER function sets search_path',
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint);
select test.eq('no app function is callable by anon, authenticated or PUBLIC',
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app'
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint);
select test.eq('the service_role callable list is exactly the pinned list',
  (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and has_function_privilege('service_role', p.oid, 'execute')),
  'admin_digest_due,admin_digest_queue,admin_email_rule_set,admin_email_rules_read,agent_desk_do,agent_op,agent_overview,agreement_current,ai_served_add,ai_spend,alert_seen,bug_pictures_gone,bug_pictures_old,campaign_next,campaign_queue,capture_enquiry,case_answer,case_public,case_view,change_answers,chat_ai_reply,chat_contact,chat_handoff,chat_link_lead,chat_open,chat_poll,chat_reply_email,chat_staff_note,chat_taste_set,chat_typing,chat_visitor_message,client_checks,client_delete_begin,client_delete_finish,client_delete_state,client_document,client_error_add,client_for_almash,client_glance,client_glance_due,client_glance_phone,client_home,client_link_begin,client_link_use,client_me,client_native_push_put,client_native_push_remove,client_notify_get,client_notify_set,client_post,client_project,client_referral,client_reports,client_session_client,client_session_end,client_session_end_all,client_session_start,client_statement,comms_sweep,crash_todos_sweep,crypto_help,crypto_pay_begin,crypto_pay_view,crypto_quote_make,crypto_quote_prepare,crypto_tick,crypto_transfers_save,crypto_watch_list,document_add,door,draft_read,draft_save,email_enqueue,email_job_skip,email_jobs_pending,email_suppress,enquiry_remind,game_claim,game_start,glance_card_put,glance_due,glance_phone_drop,glance_phone_put,glance_result,greeting_next,greeting_open,greeting_queue,greeting_room,gsc_begin,gsc_connect,gsc_finish,guide_me_do,guide_me_report,guide_me_state,heal_playbook_toggle,heal_resolve,heal_save_fix,heal_status,heal_tick_report,health,hub_catalog,hub_door,inbound_mail_take,inbox_mail_in,indexnow_done,indexnow_take,int_action,int_activity,int_alerts,int_changes,int_customer,int_customer_changes,int_customer_lookup,int_leads,int_leads_for,int_money,int_money_days,int_orders,int_staff,int_summary,int_todos,internal_approval_decide,internal_approvals,investor,invoice_doc,job_chat_auto_close,job_heal,job_report,lead_alerts,lead_follow,lead_forget,lead_form_done,lead_typed,learn_admin,learn_admin_save,learn_attempt,learn_check_scenes,learn_gate,learn_guide_public,learn_guides,learn_home,learn_is_admin,learn_lesson_seen,learn_role,learn_section,learn_section_status,learn_seed,learn_status,ledger_sweep,lens_do,lens_housekeeping,lens_ingest,lens_read,lens_staff_ok,lens_state,list_sort_save,list_sorts,live_map,live_map_data,live_map_now,live_map_pins,live_versions,local_admin_attempt,local_admin_read,local_admin_seal,local_admin_step,message_is_closing,my_request,my_request_answer,note_get,note_list,note_save,notify_digest_sweep,offers_run,outbox_due,outbox_result,page_domain_result,page_domains_due,page_host_allowed,page_lead,page_public,page_time_add,pdf_job_claim,pdf_job_done,pdf_job_failed,proposal_accept,proposal_ask_again,proposal_view,push_done,push_due,r2_jobs,rate_check,reply_channel_matrix,reply_in,reply_out,reply_unanswered,reply_watch,reply_watch_row,review_submit,review_view,seo_feed_begin,seo_feed_save,seo_page,seo_sitemap,seo_spokes,session_ok,session_revoke,sign_certificate,sign_complete,sign_copies_take,sign_copy_failed,sign_copy_filed,sign_doc_untold,sign_docs_chain_watch,sign_files_due,sign_files_gone,sign_notices_sent,sign_notices_take,sign_page,sign_page_file,sign_request_create,sign_request_facts,sign_sign,sign_tell,site_alert_emails,site_error_log,site_errors_read,site_public,site_words_error,slow_pages_tick,social_plan_sweep,sso_jti_remember,staff_digests,staff_digests_more,staff_document,staff_invites_sync,staff_session,staff_sign_in,staff_sync,tick_minute,track,unsubscribe,upload_claim,upload_done,upload_release,visit_live_purge,visit_seen'::text);
select test.eq('service_role holds no table grant at all (kit 0.1.1 grants are taken back in 0013)', (select count(*) from information_schema.role_table_grants where table_schema = 'app' and grantee = 'service_role'), 0::bigint);
select test.ok('the audit log refuses TRUNCATE', exists (select 1 from pg_trigger where tgrelid = 'app.audit_log'::regclass and tgname = 'audit_log_no_truncate'));

-- the door
insert into app.staff (id, email, name, role, owner) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test', 'Avery Admin', 'admin', true),
  ('00000000-0000-4000-8000-0000000000a2', 'sales@example.test', 'Sam Sales', 'sales', false),
  ('00000000-0000-4000-8000-0000000000a3', 'sales2@example.test', 'Sky Sales', 'sales', false),
  ('00000000-0000-4000-8000-0000000000a4', 'gone@example.test', 'Gone Staff', 'sales', false);
update app.staff set active = false where id = '00000000-0000-4000-8000-0000000000a4';
select test.throws('door refuses without the second step', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal1', 'staff_read', 'today', '{}')$$, '%second step%');
select test.throws('door refuses a suspended member', $$select app.door('00000000-0000-4000-8000-0000000000a4', 'aal2', 'staff_read', 'today', '{}')$$, '%do not have access%');
select test.throws('door refuses an unknown person', $$select app.door('00000000-0000-4000-8000-0000000000ff', 'aal2', 'staff_read', 'today', '{}')$$, '%do not have access%');
select test.throws('sales cannot call an admin read', $$select app.door('00000000-0000-4000-8000-0000000000a2', 'aal2', 'admin_read', 'settings', '{}')$$, '%administrators%');
select test.throws('an unlisted name is refused', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'drop_everything', '{}')$$, '%not available%');
select test.throws('an unknown call tier is refused', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'ops_do', 'whoami', '{}')$$, '%not available%');
select test.lives('admin reads settings', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_read', 'settings', '{}')$$);
select test.throws('a setting keeps its kind', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'setting_set', '{"key":"leads.claim_minutes","value":"soon"}')$$, '%wrong kind%');
select test.lives('admin changes a setting', $$select app.door('00000000-0000-4000-8000-0000000000a1', 'aal2', 'admin_do', 'setting_set', '{"key":"leads.claim_minutes","value":45}')$$);
select test.eq('the change is audited with old and new', (select detail ->> 'old' from app.audit_log where action = 'setting_set' order by id desc limit 1), '60');
select test.throws('the audit log cannot be edited', $$update app.audit_log set action = 'x'$$, '%cannot be changed%');
select test.throws('staff role list is fixed', $$insert into app.staff (id, email, name, role) values (gen_random_uuid(), 'x@example.test', 'X', 'owner')$$);

-- sessions and break-glass
select app.session_revoke('sid-revoked', 'test');
select test.ok('a revoked session is refused', not app.session_ok('sid-revoked', '00000000-0000-4000-8000-0000000000a2'));
select test.ok('a suspended member is refused at once', not app.session_ok('sid-live', '00000000-0000-4000-8000-0000000000a4'));
select test.ok('a live session passes', app.session_ok('sid-live', '00000000-0000-4000-8000-0000000000a2'));
select test.ok('break-glass is off until set', not (app.local_admin_read() ->> 'enabled')::boolean);
select test.ok('a refused break-glass attempt returns nobody', app.local_admin_attempt(false, 's1') is null);
select test.ok('a break-glass sign-in returns the local admin', app.local_admin_attempt(true, 's2') is not null);
select test.ok('a break-glass sign-in is audited', exists (select 1 from app.audit_log where action = 'break_glass_sign_in'));
select test.ok('and raises a critical site alert', exists (select 1 from app.site_alert where code = 'break_glass_used' and severity = 'critical'));
select test.ok('a jti is accepted once', app.sso_jti_remember('j1', now() + interval '10 minutes') and not app.sso_jti_remember('j1', now() + interval '10 minutes'));
