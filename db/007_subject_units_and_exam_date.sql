-- course units and the next exam date, both optional, for ranking what to study.
-- only adds nullable columns, so the api that predates this file keeps working.
alter table subjects
    add column units numeric(3, 1) check (units > 0 and units <= 30),
    add column exam_date date;
