ALTER TABLE `orders`
    ADD COLUMN `subtotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `service_charge` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `tax_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0;

UPDATE `orders` SET `subtotal` = `total`;

ALTER TABLE `orders`
    MODIFY COLUMN `subtotal` DECIMAL(14, 2) NOT NULL,
    MODIFY COLUMN `service_charge` DECIMAL(14, 2) NOT NULL,
    MODIFY COLUMN `tax_amount` DECIMAL(14, 2) NOT NULL;

ALTER TABLE `ingredients`
    ADD COLUMN `supplier_code` VARCHAR(50) NULL;

CREATE UNIQUE INDEX `ingredients_supplier_code_key`
    ON `ingredients`(`supplier_code`);

ALTER TABLE `supplier_prices`
    ADD COLUMN `supplier_updated_at` DATETIME(0) NULL;
