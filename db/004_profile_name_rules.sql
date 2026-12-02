-- name rules for every way a name gets in: PATCH /me checks them in code, but a direct supabase signUp
-- puts raw_user_meta_data.name straight into the trigger, so the database enforces them too.
-- applied directly with SQL on 2026-12-02 (all 4 existing profiles passed the check first)
begin;
alter table profiles
add constraint profiles_name_ok check (
        char_length(btrim(name)) between 1 and 50
        and name !~ '[[:cntrl:]]'
    );
-- same as 002, but the metadata name is cleaned: control chars stripped, blank falls back to the email, max 50
create or replace function public.handle_new_user() returns trigger language plpgsql security definer
set search_path = '' as $$ begin
insert into public.profiles (id, name)
values (
        new.id,
        left(
            coalesce(
                nullif(
                    btrim(regexp_replace(new.raw_user_meta_data->>'name', '[[:cntrl:]]', '', 'g')),
                    ''
                ),
                split_part(new.email, '@', 1)
            ),
            50
        )
    );
return new;
end;
$$;
commit;
