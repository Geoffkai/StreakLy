begin;
-- Creates a profile row for every new sign-up. 004 replaces it with a version that cleans the name.
-- security definer: runs with the owner's rights, because the auth system
-- that inserts the user can't write to public.profiles itself.
-- search_path = '': blocks search_path tricks; that's why every name is
-- written in full (public.profiles).
create function public.handle_new_user() returns trigger language plpgsql security definer
set search_path = '' as $$ begin
insert into public.profiles (id, name)
values (
        new.id,
        -- Name from SignUp.tsx (options.data.name), else the email prefix.
        coalesce (
            new.raw_user_meta_data->>'name',
            split_part(new.email, '@', 1)
        )
    );
return new;
end;
$$;
-- Create the trigger
create trigger on_auth_user_created
after
insert on auth.users for each row execute function public.handle_new_user();
commit;