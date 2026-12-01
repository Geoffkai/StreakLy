-- private bucket for session proof photos (SID_22). no storage policies on purpose:
-- browsers only reach it through short-lived signed URLs the server creates.
-- study_sessions.proof_image_path (001) holds the object path, e.g. <userId>/<sessionId>/<uuid>.jpg
-- applied directly with SQL on 2026-12-02 (bucket proofs: private, 5242880 bytes, jpeg/png/webp)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
