-- ShopEase Docker init: allow the backend container to connect.
-- MySQL's entrypoint runs schema/seed/images first, then this file.

CREATE USER IF NOT EXISTS 'shopease_lab'@'%' IDENTIFIED BY 'LabPass123!';
GRANT SELECT, INSERT, UPDATE, DELETE ON shopease_lab.* TO 'shopease_lab'@'%';
FLUSH PRIVILEGES;
