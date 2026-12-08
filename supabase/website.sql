-- Apply in the Prunity project's SQL Editor. All writes from a visitor go through the RPC.
begin;

create schema if not exists prunity_website;
revoke all on schema prunity_website from public, anon, authenticated;
grant usage on schema prunity_website to anon, authenticated, service_role;

create table if not exists prunity_website.messages (
  request_id uuid primary key,
  received_at timestamptz not null default now(),
  email text not null check (length(email) <= 254),
  message text not null check (length(message) between 1 and 2000),
  newsletter_opt_in boolean not null
);
create table if not exists prunity_website.newsletter_subscribers (
  email text primary key,
  subscribed_at timestamptz not null default now(),
  source text not null check (source in ('website_contact', 'website_newsletter')),
  consent_text text not null
);

alter table prunity_website.messages enable row level security;
alter table prunity_website.newsletter_subscribers enable row level security;
revoke all on prunity_website.messages, prunity_website.newsletter_subscribers from public, anon, authenticated;

grant insert (request_id, email, message, newsletter_opt_in) on prunity_website.messages to anon, authenticated;
grant insert (email, source, consent_text) on prunity_website.newsletter_subscribers to anon, authenticated;
grant select on prunity_website.messages, prunity_website.newsletter_subscribers to service_role;

drop policy if exists website_messages_insert on prunity_website.messages;
create policy website_messages_insert on prunity_website.messages for insert to anon, authenticated
  with check (email ~ '^[^[:space:]@]+@[^[:space:]@]+$' and message ~ '[^[:space:]]');
drop policy if exists website_subscribers_insert on prunity_website.newsletter_subscribers;
create policy website_subscribers_insert on prunity_website.newsletter_subscribers for insert to anon, authenticated
  with check (email ~ '^[^[:space:]@]+@[^[:space:]@]+$' and length(email) <= 254
    and consent_text in ('Get emails from Prunity about new features and app updates.',
                         'Also email me the Prunity newsletter and app updates.'));

create or replace function public.submit_website_inquiry(
  p_request_id uuid, p_email text, p_message text, p_newsletter boolean
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  address text := lower(btrim(p_email));
  note text := btrim(p_message);
begin
  if p_request_id is null or address is null or length(address) > 254
    or address !~ '^[^[:space:]@]+@[^[:space:]@]+$'
    or p_newsletter is null or (note is null and not p_newsletter)
    or (note is not null and (length(note) not between 1 and 2000 or note !~ '[^[:space:]]')) then
    raise exception using errcode = '22023', message = 'Invalid website submission';
  end if;

  if note is not null then
    insert into prunity_website.messages (request_id, email, message, newsletter_opt_in)
    values (p_request_id, address, note, p_newsletter)
    on conflict do nothing;
    if not found then return; end if;
  end if;

  if p_newsletter then
    insert into prunity_website.newsletter_subscribers (email, source, consent_text)
    values (address,
      case when note is null then 'website_newsletter' else 'website_contact' end,
      case when note is null then 'Get emails from Prunity about new features and app updates.'
           else 'Also email me the Prunity newsletter and app updates.' end)
    on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.submit_website_inquiry(uuid, text, text, boolean) from public;
grant execute on function public.submit_website_inquiry(uuid, text, text, boolean) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
