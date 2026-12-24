-- a topic's note for next time, and when it was written: it stops showing once a later session starts.
-- a user's study time in their own words, like "After dinner, at my desk".
-- only adds nullable columns, so the api that predates this file keeps working.
alter table topics
    add column next_note text check (char_length(next_note) <= 200),
    add column next_note_at timestamptz;

alter table profiles
    add column study_time text check (char_length(study_time) <= 100);
