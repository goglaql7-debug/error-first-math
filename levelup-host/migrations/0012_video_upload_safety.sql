ALTER TABLE video_chunks ADD COLUMN created_at TEXT;

DROP TABLE IF EXISTS monthly_media_usage;
