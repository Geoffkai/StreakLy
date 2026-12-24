-- one optional web link per topic (notes, an online PDF, a playlist), opened next to the timer.
-- only adds a nullable column, so the api that predates this file keeps working.
alter table topics
    add column study_url text check (study_url ~* '^https?://' and char_length(study_url) <= 2048);
