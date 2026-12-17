begin;

create table public.gift_accounts (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  bank_name text not null,
  account_number text not null,
  account_holder text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gift_accounts_bank_name_length check (char_length(bank_name) between 2 and 80),
  constraint gift_accounts_account_number_length check (char_length(account_number) between 4 and 40),
  constraint gift_accounts_account_holder_length check (char_length(account_holder) between 2 and 120)
);

create index gift_accounts_invitation_sort_idx
on public.gift_accounts(invitation_id, sort_order, created_at);

create or replace function public.is_published_invitation(inv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invitations
    where id = inv_id
      and status = 'published'
  );
$$;

revoke all on function public.is_published_invitation(uuid) from public;
grant execute on function public.is_published_invitation(uuid) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_invitation(uuid) to authenticated;

alter table public.gift_accounts enable row level security;

revoke all privileges on table public.gift_accounts from public, anon, authenticated;
grant select, insert, update, delete on table public.gift_accounts to authenticated;
grant select on table public.gift_accounts to anon;

create policy gift_accounts_public_read
on public.gift_accounts
for select to anon, authenticated
using (public.is_published_invitation(invitation_id));

create policy gift_accounts_owner_manage
on public.gift_accounts
for all to authenticated
using (
  public.is_admin()
  or public.owns_invitation(invitation_id)
)
with check (
  public.is_admin()
  or public.owns_invitation(invitation_id)
);

commit;
