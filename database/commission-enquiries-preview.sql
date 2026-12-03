-- New preview intake only. No changes to orders, inventory or existing HQ tables.
create table butterflii.commission_enquiries_preview (
 id uuid primary key, reference text not null unique,
 fingerprint text not null check(length(fingerprint)=64),
 brief jsonb not null check(jsonb_typeof(brief)='object'),
 files jsonb not null default '[]'::jsonb,
 ip_hash text not null check(length(ip_hash)=64),
 state text not null default 'receiving' check(state in ('receiving','saved')),
 created_at timestamptz not null default now(), saved_at timestamptz
);
alter table butterflii.commission_enquiries_preview enable row level security;
revoke all on butterflii.commission_enquiries_preview from public,anon,authenticated;
grant select,insert,update on butterflii.commission_enquiries_preview to service_role;
create index commission_enquiries_preview_rate on butterflii.commission_enquiries_preview(ip_hash,created_at);
create index commission_enquiries_preview_created on butterflii.commission_enquiries_preview(created_at);
create table butterflii.commission_crm_outbox_preview (
 enquiry_id uuid primary key references butterflii.commission_enquiries_preview(id),
 state text not null default 'awaiting_configuration' check(state in ('awaiting_configuration','queued','processing','sent','needs_review')),
 ghl_contact_id text,ghl_opportunity_id text,created_at timestamptz not null default now(),last_error_code text
);
alter table butterflii.commission_crm_outbox_preview enable row level security;
revoke all on butterflii.commission_crm_outbox_preview from public,anon,authenticated;
grant select,insert,update on butterflii.commission_crm_outbox_preview to service_role;
grant usage on schema butterflii to service_role;
create function public.butterflii_commission_intake_preview(p_id uuid,p_fingerprint text,p_ip_hash text,p_brief jsonb,p_files jsonb,p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare existing butterflii.commission_enquiries_preview; ref text;
begin
 if length(p_fingerprint)<>64 or length(p_ip_hash)<>64 or p_action not in ('begin','complete') then raise exception 'invalid_intake'; end if;
 perform pg_advisory_xact_lock(hashtext('butterflii-preview-intake'));
 select * into existing from butterflii.commission_enquiries_preview where id=p_id;
 if found then
  if existing.fingerprint<>p_fingerprint then raise exception 'idempotency_conflict'; end if;
  if existing.state='saved' then return jsonb_build_object('reference',existing.reference,'state','saved'); end if;
 else
  if p_action<>'begin' then raise exception 'missing_intake'; end if;
  if (select count(*) from butterflii.commission_enquiries_preview where ip_hash=p_ip_hash and created_at>now()-interval '1 hour')>=8 or
     (select count(*) from butterflii.commission_enquiries_preview where created_at>now()-interval '1 day')>=300 then raise exception 'intake_rate_limit'; end if;
  ref:='BFL-'||upper(replace(p_id::text,'-',''));
  insert into butterflii.commission_enquiries_preview(id,reference,fingerprint,brief,ip_hash) values(p_id,ref,p_fingerprint,p_brief,p_ip_hash);
  select * into existing from butterflii.commission_enquiries_preview where id=p_id;
 end if;
 if p_action='complete' then
  update butterflii.commission_enquiries_preview set files=p_files,state='saved',saved_at=now() where id=p_id;
  insert into butterflii.commission_crm_outbox_preview(enquiry_id) values(p_id) on conflict do nothing;
  return jsonb_build_object('reference',existing.reference,'state','saved');
 end if;
 return jsonb_build_object('reference',existing.reference,'state','receiving');
end $$;
revoke all on function public.butterflii_commission_intake_preview(uuid,text,text,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.butterflii_commission_intake_preview(uuid,text,text,jsonb,jsonb,text) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('butterflii-enquiry-preview-private','butterflii-enquiry-preview-private',false,3145728,array['image/jpeg','image/png','image/webp']);
