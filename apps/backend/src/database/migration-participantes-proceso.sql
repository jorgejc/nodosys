BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'process_participants_document_type_enum') THEN
    CREATE TYPE process_participants_document_type_enum AS ENUM ('CC', 'TI', 'RC', 'PA', 'CE');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS process_participants (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id       UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  first_names      VARCHAR(200) NOT NULL,
  last_names       VARCHAR(200) NOT NULL DEFAULT '',
  document_type    process_participants_document_type_enum,
  document_number  VARCHAR(50),
  phone            VARCHAR(30),
  email            VARCHAR(200),
  match_key        VARCHAR(260) NOT NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_process_participants_match
  ON process_participants(process_id, match_key);

ALTER TABLE session_attendees
  ADD COLUMN IF NOT EXISTS participant_id UUID REFERENCES process_participants(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_session_attendees_participant
  ON session_attendees(session_id, participant_id);

CREATE INDEX IF NOT EXISTS idx_session_attendees_participant
  ON session_attendees(participant_id);

CREATE OR REPLACE FUNCTION participant_match_key(p_full_name TEXT, p_document TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN lower(regexp_replace(coalesce(p_document, ''), '\s', '', 'g')) <> ''
      THEN 'doc:' || lower(regexp_replace(p_document, '\s', '', 'g'))
    ELSE 'name:' || lower(btrim(regexp_replace(coalesce(p_full_name, ''), '\s+', ' ', 'g')))
  END
$$;

CREATE TEMP TABLE tmp_pending_attendees ON COMMIT DROP AS
SELECT
  sa.id,
  sa.session_id,
  sa.full_name,
  sa.document_number,
  sa.attended,
  cs.process_id,
  cs.date,
  cs.session_number,
  participant_match_key(sa.full_name, sa.document_number) AS match_key
FROM session_attendees sa
JOIN course_sessions cs ON cs.id = sa.session_id
WHERE cs.process_id IS NOT NULL
  AND sa.participant_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM session_attendees linked
    WHERE linked.session_id = sa.session_id
      AND linked.participant_id IS NOT NULL
      AND participant_match_key(linked.full_name, linked.document_number)
          = participant_match_key(sa.full_name, sa.document_number)
  );

INSERT INTO process_participants (process_id, first_names, last_names, document_type, document_number, match_key)
SELECT DISTINCT ON (t.process_id, t.match_key)
  t.process_id,
  btrim(regexp_replace(t.full_name, '\s+', ' ', 'g')),
  '',
  NULL,
  NULLIF(btrim(t.document_number), ''),
  t.match_key
FROM tmp_pending_attendees t
ORDER BY t.process_id, t.match_key, t.date DESC, t.session_number DESC
ON CONFLICT (process_id, match_key) DO NOTHING;

WITH matched AS (
  SELECT
    t.id,
    p.id AS participant_id,
    ROW_NUMBER() OVER (
      PARTITION BY t.session_id, p.id
      ORDER BY t.attended DESC, t.id
    ) AS rn
  FROM tmp_pending_attendees t
  JOIN process_participants p
    ON p.process_id = t.process_id
   AND p.match_key  = t.match_key
  WHERE NOT EXISTS (
    SELECT 1
    FROM session_attendees x
    WHERE x.session_id = t.session_id
      AND x.participant_id = p.id
  )
)
UPDATE session_attendees sa
SET participant_id = m.participant_id
FROM matched m
WHERE sa.id = m.id
  AND m.rn = 1;

COMMIT;
