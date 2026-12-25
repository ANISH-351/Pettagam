-- Invoices (plans/08-invoices.md §4). There are none yet, so nothing has to be converted.
-- Our own numbers stay unique through `ownNumber`; two old bills may have the same number.
-- (Written by hand: the generated script would have dropped the link from Invoice to Company.)

-- AlterTable
ALTER TABLE `Invoice` ADD COLUMN `buyerPoNumber` VARCHAR(40) NULL,
    ADD COLUMN `givenAt` DATETIME(3) NULL,
    ADD COLUMN `importBatchId` VARCHAR(191) NULL,
    ADD COLUMN `ownNumber` VARCHAR(20) NULL,
    ADD COLUMN `seller` JSON NULL;

-- CreateIndex
CREATE INDEX `Invoice_companyId_kind_number_idx` ON `Invoice`(`companyId`, `kind`, `number`);

-- CreateIndex
CREATE UNIQUE INDEX `Invoice_companyId_ownNumber_key` ON `Invoice`(`companyId`, `ownNumber`);

-- DropIndex
DROP INDEX `Invoice_companyId_kind_number_key` ON `Invoice`;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_importBatchId_fkey` FOREIGN KEY (`importBatchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
