-- 0054 REQ-068: the client referral reward is 5 percent (500 basis points) of what the referred client pays. The owner chose
-- "5 or 10" and to decide like a founder; 5 because token margins are thin. An Admin changes it in Settings (referral group) to 10 later.
-- Client referrers already created at 0 get the new rate; a partner's own rate (set by an Admin) is not touched.
update app.setting set value = '500' where key = 'referral.client_reward_bp' and value = '0';
update app.referral_partner set reward_bp = app.setting_int('referral.client_reward_bp', 0) where kind = 'client' and reward_bp = 0;
update app.schema_marker set version = 54, applied_at = now();
