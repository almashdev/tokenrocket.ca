-- 0050 Privacy policy version 4: names the referral cookie (tr_ref). Earlier versions stay on record.
insert into app.legal_text (code, version, title, published_at, body)
select code, version + 1, title, now(),
       replace(body, 'The payment pages load nothing from another site.',
         'If you open a referral link, we also set one first-party cookie, tr_ref, for 30 days. It holds only the referral code, so that a referral partner can be credited if you later ask us for a proposal. It is not used for tracking or advertising, and you can clear it in your browser at any time. The payment pages load nothing from another site.')
  from app.legal_text where code = 'privacy' and version = (select max(version) from app.legal_text where code = 'privacy');
update app.schema_marker set version = 50, applied_at = now();
