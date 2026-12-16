-- בס"ד
-- =====================================================================
-- נתי SAFE · השלמת הממשק מול נתבוט · 16.12.26
-- 1) לוח המודעות בבית כנסת: כמה מודעות בכל פעם (sites.ann_per_page / ann_page_sec)
-- 2) מורשים זמניים ומתוזמנים (wa_users.starts_at / expires_at) + תפקיד טלפון (גבאי ☎️)
-- מריצים פעם אחת ב-Supabase → SQL Editor → Run. בטוח להרצה חוזרת.
-- =====================================================================

alter table public.sites    add column if not exists ann_per_page integer;
alter table public.sites    add column if not exists ann_page_sec integer;
alter table public.wa_users add column if not exists starts_at   timestamptz;
alter table public.wa_users add column if not exists expires_at  timestamptz;

-- ---------- 1) לוח המודעות ----------
create or replace function public.nsf_set_ann_pages(p_token text, p_site text, p_per integer, p_sec integer)
returns jsonb language plpgsql volatile security definer set search_path = public as $f$
declare v_per int; v_sec int;
begin
  if not public.nsf_site_can(p_token, p_site) then return jsonb_build_object('ok',false,'err','אין הרשאה'); end if;
  v_per := greatest(0, least(8, coalesce(p_per, 0)));        -- 0 = כל המודעות יחד
  v_sec := greatest(5, least(120, coalesce(p_sec, 15)));
  update public.sites set ann_per_page = v_per, ann_page_sec = v_sec where id::text = p_site;
  return jsonb_build_object('ok', true, 'per', v_per, 'sec', v_sec);
end; $f$;
grant execute on function public.nsf_set_ann_pages(text,text,integer,integer) to anon, authenticated;

-- ---------- 2) מורשים: רשימה עם תוקף ותפקיד טלפון ----------
create or replace function public.nsf_wa_users(p_token text, p_site text)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v_pp jsonb;
begin
  if not public.nsf_site_can(p_token, p_site) then return jsonb_build_object('ok',false,'err','אין הרשאה'); end if;
  begin
    select coalesce(nullif(v,''),'{}')::jsonb into v_pp from public.nsf_config where k = 'wa_phone_perm';
  exception when others then v_pp := '{}'::jsonb; end;
  v_pp := coalesce(v_pp, '{}'::jsonb);
  return jsonb_build_object('ok',true,'rows',coalesce((
    select jsonb_agg(jsonb_build_object('id',id,'phone',phone,'name',name,'role',role,'active',active,
             'starts_at',starts_at,'expires_at',expires_at,
             'phone_role', v_pp ->> (phone || '|' || site_id::text)) order by role, name)
      from public.wa_users where site_id::text = p_site),'[]'::jsonb));
end; $f$;
grant execute on function public.nsf_wa_users(text,text) to anon, authenticated;

-- תוקף + תפקיד טלפון למורשה (אחרי nsf_wa_user_save). p_prole: '' | 'phone' (עורך + גבאי ☎️) | 'gabbai' (גבאי ☎️ בלבד)
-- התחלה עתידית → active=false; נתבוט מפעיל בזמן ומוחק כשעובר התוקף (כל דקה).
create or replace function public.nsf_wa_user_extra(p_token text, p_site text, p_phone text, p_prole text,
                                                     p_starts timestamptz, p_expires timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = public as $f$
declare v_ph text; v_pp jsonb; v_key text; v_n int;
begin
  if not public.nsf_site_can(p_token, p_site) then return jsonb_build_object('ok',false,'err','אין הרשאה'); end if;
  v_ph := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  if v_ph like '0%' then v_ph := '972' || substr(v_ph, 2); end if;
  if p_expires is not null and p_starts is not null and p_expires <= p_starts then
    return jsonb_build_object('ok',false,'err','התוקף חייב להיות אחרי ההתחלה');
  end if;
  update public.wa_users
     set starts_at = case when p_starts is not null and p_starts > now() then p_starts else null end,
         expires_at = p_expires,
         active = (p_starts is null or p_starts <= now())
   where phone = v_ph and site_id::text = p_site;
  get diagnostics v_n = row_count;
  if v_n = 0 then return jsonb_build_object('ok',false,'err','המורשה לא נמצא'); end if;

  -- תפקיד טלפון (אותו מבנה שנתבוט משתמש בו: nsf_config wa_phone_perm)
  begin
    select coalesce(nullif(v,''),'{}')::jsonb into v_pp from public.nsf_config where k = 'wa_phone_perm';
  exception when others then v_pp := '{}'::jsonb; end;
  v_pp := coalesce(v_pp, '{}'::jsonb);
  v_key := v_ph || '|' || p_site;
  if p_prole in ('phone','gabbai') then v_pp := v_pp || jsonb_build_object(v_key, p_prole);
  else v_pp := v_pp - v_key; end if;
  insert into public.nsf_config(k, v) values ('wa_phone_perm', v_pp::text)
    on conflict (k) do update set v = excluded.v;
  return jsonb_build_object('ok', true);
end; $f$;
grant execute on function public.nsf_wa_user_extra(text,text,text,text,timestamptz,timestamptz) to anon, authenticated;
