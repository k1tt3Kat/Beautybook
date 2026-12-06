BEGIN;

ALTER TABLE app_user
ADD CONSTRAINT chk_username_not_empty
CHECK (TRIM(username) <> '');

ALTER TABLE app_user
ADD CONSTRAINT chk_email_not_empty
CHECK (TRIM(email) <> '');

ALTER TABLE app_user
ADD CONSTRAINT chk_password_hash_not_empty
CHECK (TRIM(password_hash) <> '');


ALTER TABLE category
ADD CONSTRAINT chk_category_name_not_empty
CHECK (TRIM(name) <> '');


ALTER TABLE cosmetic_item
ADD CONSTRAINT chk_item_name_not_empty
CHECK (TRIM(name) <> '');

COMMIT;
