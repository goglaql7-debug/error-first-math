CREATE TABLE video_chunks_v2 (
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  seq INTEGER NOT NULL,
  mime TEXT NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY (lesson_id, version, seq)
);
--> statement-breakpoint

INSERT INTO video_chunks_v2 (lesson_id, version, seq, mime, bytes)
SELECT c.lesson_id, COALESCE(l.video_key, 'legacy'), c.seq, c.mime, c.bytes
FROM video_chunks c JOIN lessons l ON l.id = c.lesson_id;
--> statement-breakpoint

DROP TABLE video_chunks;
--> statement-breakpoint

ALTER TABLE video_chunks_v2 RENAME TO video_chunks;