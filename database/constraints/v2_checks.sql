ALTER TABLE cosmetic_item
ADD CONSTRAINT chk_pao_months_positive
CHECK (pao_months > 0);