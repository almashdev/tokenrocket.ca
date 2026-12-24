# 0075: the staff portal is easy to move around in (REQ-028)

- `staff_read:find` (`app.staff_find`): the quick find over projects, leads, enquiries, invoices and clients, at most six of each, with the role rules of their lists. Sales find their own leads and the open pool, and an email only on a lead they hold. Invoices are for Admin and Finance, client accounts for Admin.
- `admin_do:settings_save` (`app.admin_settings_save`): one save for a section of settings, all or nothing, one audit line per value that changed. A refusal names the setting.
- `staff_read:projects` takes the status `late`: a project with a milestone past its date.
- `staff_read:money` counts the transfers that matched no invoice, the same ones Payments lists. Before, it counted matched ones still arriving and missed confirmed ones.
- The books: accounts 1000, 1200 and 5010 (cards, disputes, chargebacks) are switched off, because TokenRocket is paid in crypto only. An entry already on one still shows and the reports still balance. Account 5000 is now Wallet and network fees.

Test: db/tests/51_portal_ease.sql.
