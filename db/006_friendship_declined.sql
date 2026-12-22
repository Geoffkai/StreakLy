-- a declined request is kept (not deleted) so the decliner can block an immediate re-send
alter table friendships drop constraint friendships_status_check;
alter table friendships add constraint friendships_status_check
  check (status in ('pending', 'accepted', 'declined'));
