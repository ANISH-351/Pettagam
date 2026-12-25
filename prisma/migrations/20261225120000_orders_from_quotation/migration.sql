-- One order per quotation becomes "one order that isn't cancelled", which the app checks itself.
-- The foreign key needs an index, so it is dropped first and put back at the end.

-- DropForeignKey
ALTER TABLE `Order` DROP FOREIGN KEY `Order_quotationId_fkey`;

-- DropIndex
DROP INDEX `Order_quotationId_key` ON `Order`;

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `ratesToCheck` BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX `Order_quotationId_idx` ON `Order`(`quotationId`);

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
