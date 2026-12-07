create or replace function public.review_flag(flag_id uuid, note text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_business_id uuid;
  v_note text;
begin
  v_note := pg_catalog.btrim(note);
  if v_user_id is null then
    raise exception 'You can''t do that.' using errcode = '42501';
  end if;

  if v_note is null or pg_catalog.char_length(v_note) not between 3 and 200 then
    raise exception 'Enter a note of 3 to 200 characters.' using errcode = '22023';
  end if;

  select f.business_id into v_business_id
  from public.flags as f
  where f.id = flag_id;

  if not found or not public.is_owner_of(v_business_id) then
    raise exception 'You can''t do that.' using errcode = '42501';
  end if;

  update public.flags as f
  set status = 'Reviewed'::public.flag_status,
      review_note = v_note,
      reviewed_by = v_user_id
  where f.id = flag_id
    and f.status = 'Open'::public.flag_status;

  if not found then
    raise exception 'This flag has already been reviewed.' using errcode = '55000';
  end if;
end;
$function$;

revoke all on function public.review_flag(uuid, text) from public;
revoke execute on function public.review_flag(uuid, text) from anon;
grant execute on function public.review_flag(uuid, text) to authenticated;
