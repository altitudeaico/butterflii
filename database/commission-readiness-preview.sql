-- Readiness is checkpointed only after the full CRM note and final opportunity update.
alter table butterflii.commission_crm_outbox_preview add column ghl_brief_ready boolean not null default false;
create or replace function public.butterflii_commission_crm_preview(p_id uuid,p_action text,p_update jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item butterflii.commission_crm_outbox_preview; enquiry butterflii.commission_enquiries_preview;
begin
 select * into item from butterflii.commission_crm_outbox_preview where enquiry_id=p_id for update;
 if not found then raise exception 'missing_enquiry'; end if;
 if p_action='claim' then
  if item.state not in ('awaiting_configuration','queued') then return jsonb_build_object('state',item.state); end if;
  update butterflii.commission_crm_outbox_preview set state='processing',claimed_at=now() where enquiry_id=p_id;
  select * into enquiry from butterflii.commission_enquiries_preview where id=p_id and state='saved';
  if not found then raise exception 'enquiry_not_saved'; end if;
  return to_jsonb(item)||jsonb_build_object('state','claimed','reference',enquiry.reference,'brief',enquiry.brief,'files',enquiry.files);
 end if;
 if p_action not in ('checkpoint','sent','failed') or item.state<>'processing' then raise exception 'invalid_crm_transition'; end if;
 update butterflii.commission_crm_outbox_preview set
  ghl_contact_id=coalesce(p_update->>'ghl_contact_id',ghl_contact_id),
  ghl_opportunity_id=coalesce(p_update->>'ghl_opportunity_id',ghl_opportunity_id),
  ghl_brief_ready=ghl_brief_ready or coalesce((p_update->>'ghl_brief_ready')::boolean,false),
  ghl_note_id=coalesce(p_update->>'ghl_note_id',ghl_note_id),
  state=case when p_action='sent' then 'sent' when p_action='failed' then 'needs_review' else 'processing' end,
  last_error_code=case when p_action='failed' then left(p_update->>'error',80) else null end
 where enquiry_id=p_id;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.butterflii_commission_crm_preview(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.butterflii_commission_crm_preview(uuid,text,jsonb) to service_role;
