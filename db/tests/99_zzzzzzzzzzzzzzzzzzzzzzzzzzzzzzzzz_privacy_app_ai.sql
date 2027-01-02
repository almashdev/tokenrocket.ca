-- REQ-120 The privacy policy names the AI services that read chat text, the phone alert token and app error reports (0156).
select test.suite('privacy: app and AI');
select test.ok('it says who reads chat text and what the app sends', (select body like '%AI services that Cloudflare and Anthropic run for us%' and body like '%also read enquiries and client records%' and body like '%asks you before your first words%' and body not like '%does not send your messages to another company%'
  and body like '%token your phone gives us%' and body like '%error message and the page%' from app.legal_text where code = 'privacy' order by version desc limit 1));
