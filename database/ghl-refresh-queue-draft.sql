-- Draft only; not applied. No contact payloads or credentials stored.
create table butterflii.ghl_refresh_queue (
 location_id text not null,
 kind text not null check (kind in ('contact','opportunity')),
 remote_id text not null,
 generation bigint not null default 1,
 lease_generation bigint,
 lease_until timestamptz,
 requested_at timestamptz not null default clock_timestamp(),
 primary key(location_id,kind,remote_id),
 check (location_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 check (remote_id ~ '^[A-Za-z0-9_-]{1,128}$')
);
alter table butterflii.ghl_refresh_queue enable row level security;
revoke all on butterflii.ghl_refresh_queue from public, anon, authenticated;
-- A new event during processing increments generation, so acknowledgement
-- cannot accidentally remove work requested after the lease was acquired.
create function butterflii.enqueue_ghl_refresh(p_location text,p_kind text,p_id text)
returns void language sql security invoker set search_path = '' as $$
 insert into butterflii.ghl_refresh_queue as q(location_id,kind,remote_id)
 values(p_location,p_kind,p_id)
 on conflict(location_id,kind,remote_id) do update
 set generation=q.generation+1,requested_at=clock_timestamp();
$$;
revoke all on function butterflii.enqueue_ghl_refresh(text,text,text) from public, anon, authenticated;
-- Claim/acknowledge operations and least-privilege worker grants follow.

-- Lease token is unique per claim, including repeated claims of the same generation.
alter table butterflii.ghl_refresh_queue add column lease_token uuid;
alter table butterflii.ghl_refresh_queue add column attempts integer not null default 0;
alter table butterflii.ghl_refresh_queue add column available_at timestamptz not null default clock_timestamp();
create function butterflii.claim_ghl_refresh(p_location text)
returns setof butterflii.ghl_refresh_queue language sql security invoker set search_path='' as $$
 with candidate as (
 select location_id,kind,remote_id from butterflii.ghl_refresh_queue
 where location_id=p_location and available_at<=clock_timestamp()
 and (lease_until is null or lease_until<=clock_timestamp())
 order by requested_at,kind,remote_id limit 1 for update skip locked
 )
 update butterflii.ghl_refresh_queue q set lease_token=gen_random_uuid(),
 lease_generation=q.generation,lease_until=clock_timestamp()+interval '60 seconds',
 attempts=q.attempts+1 from candidate c
 where (q.location_id,q.kind,q.remote_id)=(c.location_id,c.kind,c.remote_id)
 returning q.*;
$$;
create function butterflii.finish_ghl_refresh(p_location text,p_kind text,p_id text,p_token uuid,p_success boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare q butterflii.ghl_refresh_queue%rowtype;
begin
 select * into q from butterflii.ghl_refresh_queue
 where location_id=p_location and kind=p_kind and remote_id=p_id for update;
 if not found or q.lease_token is distinct from p_token or p_token is null
 or q.lease_until is null or q.lease_until<=clock_timestamp() then return false; end if;
 if p_success is true and q.generation=q.lease_generation then
 delete from butterflii.ghl_refresh_queue where location_id=p_location and kind=p_kind and remote_id=p_id;
 else
 update butterflii.ghl_refresh_queue set lease_token=null,lease_until=null,lease_generation=null,
 attempts=case when p_success is true then 0 else attempts end,
 available_at=case when p_success is true then clock_timestamp()
 else clock_timestamp()+make_interval(secs=>least(900,5*power(2,least(q.attempts,8)))::integer) end
 where location_id=p_location and kind=p_kind and remote_id=p_id;
 end if;
 return true;
end;
$$;
revoke all on function butterflii.claim_ghl_refresh(text) from public,anon,authenticated;
revoke all on function butterflii.finish_ghl_refresh(text,text,text,uuid,boolean) from public,anon,authenticated;
