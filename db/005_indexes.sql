-- indexes for foreign keys and hot queries that had none (postgres does not index the referencing side)
create index if not exists study_sessions_user_id_local_date_idx on study_sessions (user_id, local_date);
create index if not exists study_sessions_topic_id_idx on study_sessions (topic_id);
create index if not exists topics_subject_id_idx on topics (subject_id);
create index if not exists reactions_study_session_id_idx on reactions (study_session_id);
create index if not exists friendships_requester_id_idx on friendships (requester_id);
create index if not exists friendships_addressee_id_idx on friendships (addressee_id);
create index if not exists daily_plan_items_topic_id_idx on daily_plan_items (topic_id);
