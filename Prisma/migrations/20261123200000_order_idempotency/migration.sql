ALTER TABLE `orders`
    ADD COLUMN `idempotency_key` VARCHAR(100) NULL,
    ADD COLUMN `request_fingerprint` CHAR(64) NULL;

CREATE UNIQUE INDEX `orders_idempotency_key_key`
    ON `orders`(`idempotency_key`);
