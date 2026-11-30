-- Applied 2026-11-30 together with caravan_core.
-- 1) cv_is_admin is for signed-in users only (security advisor).
-- 2) cv_settings row 1 was filled with the app's sample settings
--    (src/config/defaults.ts). Prices are edited later from the admin screens.
revoke all on function public.cv_is_admin() from public, anon;
grant execute on function public.cv_is_admin() to authenticated;
