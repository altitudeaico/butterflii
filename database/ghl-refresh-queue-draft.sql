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
