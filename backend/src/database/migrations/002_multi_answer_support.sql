-- Migration 002: Support multiple correct answers per question
-- Adds JSON array columns alongside existing INT columns for backward compatibility

-- Add new JSON columns if they don't exist
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'questions' AND COLUMN_NAME = 'correct_answer_indices');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE questions ADD COLUMN correct_answer_indices JSON NULL AFTER correct_answer_index', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attempt_answers' AND COLUMN_NAME = 'selected_answer_indices');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE attempt_answers ADD COLUMN selected_answer_indices JSON NULL AFTER selected_answer_index', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Migrate existing data: convert INT to JSON array where not yet migrated
UPDATE questions SET correct_answer_indices = JSON_ARRAY(correct_answer_index) WHERE correct_answer_indices IS NULL AND correct_answer_index IS NOT NULL;

UPDATE attempt_answers SET selected_answer_indices = JSON_ARRAY(selected_answer_index) WHERE selected_answer_indices IS NULL AND selected_answer_index IS NOT NULL
