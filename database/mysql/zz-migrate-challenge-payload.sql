SET @col_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'challenge_progress' AND COLUMN_NAME = 'payload'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE challenge_progress ADD COLUMN payload TEXT NULL AFTER attempts',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
