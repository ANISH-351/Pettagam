-- CreateTable
CREATE TABLE `Company` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `address` TEXT NULL,
    `city` VARCHAR(191) NULL,
    `pincode` VARCHAR(6) NULL,
    `stateCode` CHAR(2) NOT NULL DEFAULT '33',
    `gstin` CHAR(15) NULL,
    `phone` VARCHAR(13) NULL,
    `email` VARCHAR(191) NULL,
    `bankName` VARCHAR(191) NULL,
    `bankAccountName` VARCHAR(191) NULL,
    `bankAccountNumber` VARCHAR(20) NULL,
    `bankIfsc` CHAR(11) NULL,
    `bankBranch` VARCHAR(191) NULL,
    `upiId` VARCHAR(100) NULL,
    `upiPayeeName` VARCHAR(191) NULL,
    `quotationPrefix` VARCHAR(5) NOT NULL DEFAULT 'QT',
    `orderPrefix` VARCHAR(5) NOT NULL DEFAULT 'SO',
    `invoicePrefix` VARCHAR(5) NOT NULL DEFAULT 'INV',
    `receiptPrefix` VARCHAR(5) NOT NULL DEFAULT 'RCT',
    `defaultCreditDays` INTEGER NOT NULL DEFAULT 30,
    `quoteValidityDays` INTEGER NOT NULL DEFAULT 15,
    `followUpDays` VARCHAR(30) NOT NULL DEFAULT '2,5',
    `docLanguage` ENUM('EN', 'TA') NOT NULL DEFAULT 'EN',
    `roundOffTotals` BOOLEAN NOT NULL DEFAULT true,
    `quotationTerms` TEXT NULL,
    `invoiceTerms` TEXT NULL,
    `setupHiddenAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyLogo` (
    `companyId` VARCHAR(191) NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `mimeType` VARCHAR(30) NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`companyId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(13) NULL,
    `email` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `role` ENUM('OWNER', 'SALES', 'ACCOUNTS', 'SUPERVISOR') NOT NULL,
    `language` ENUM('EN', 'TA') NOT NULL DEFAULT 'EN',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `mustChangePassword` BOOLEAN NOT NULL DEFAULT true,
    `sessionVersion` INTEGER NOT NULL DEFAULT 1,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_phone_key`(`phone`),
    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LoginAttempt` (
    `id` VARCHAR(191) NOT NULL,
    `identifier` VARCHAR(191) NOT NULL,
    `ip` VARCHAR(45) NULL,
    `success` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LoginAttempt_identifier_createdAt_idx`(`identifier`, `createdAt`),
    INDEX `LoginAttempt_ip_createdAt_idx`(`ip`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentSequence` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `docType` ENUM('QUOTATION', 'ORDER', 'INVOICE', 'RECEIPT') NOT NULL,
    `financialYear` CHAR(4) NOT NULL,
    `nextNumber` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `DocumentSequence_companyId_docType_financialYear_key`(`companyId`, `docType`, `financialYear`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ActivityLog` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `entityType` VARCHAR(30) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `entityLabel` VARCHAR(191) NULL,
    `action` VARCHAR(30) NOT NULL,
    `changes` JSON NULL,
    `meta` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ActivityLog_companyId_createdAt_idx`(`companyId`, `createdAt`),
    INDEX `ActivityLog_companyId_entityType_entityId_idx`(`companyId`, `entityType`, `entityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Customer` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `contactPerson` VARCHAR(191) NULL,
    `phone` VARCHAR(13) NULL,
    `whatsappPhone` VARCHAR(13) NULL,
    `email` VARCHAR(191) NULL,
    `gstin` CHAR(15) NULL,
    `address` TEXT NULL,
    `city` VARCHAR(191) NULL,
    `pincode` VARCHAR(6) NULL,
    `stateCode` CHAR(2) NULL,
    `creditLimit` DECIMAL(14, 2) NULL,
    `creditDays` INTEGER NULL,
    `notes` TEXT NULL,
    `importBatchId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Customer_companyId_name_idx`(`companyId`, `name`),
    INDEX `Customer_companyId_phone_idx`(`companyId`, `phone`),
    INDEX `Customer_companyId_gstin_idx`(`companyId`, `gstin`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerTag` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(40) NOT NULL,

    INDEX `CustomerTag_companyId_name_idx`(`companyId`, `name`),
    UNIQUE INDEX `CustomerTag_customerId_name_key`(`customerId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Item` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `hsnCode` VARCHAR(8) NULL,
    `unit` ENUM('PCS', 'KGS', 'MTR', 'DOZ', 'BAG', 'ROL') NOT NULL DEFAULT 'PCS',
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `defaultRate` DECIMAL(14, 2) NULL,
    `category` VARCHAR(60) NULL,
    `description` TEXT NULL,
    `importBatchId` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Item_companyId_name_idx`(`companyId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerItemRate` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `rate` DECIMAL(14, 2) NOT NULL,
    `discountType` ENUM('PERCENT', 'AMOUNT') NULL,
    `discountValue` DECIMAL(14, 2) NULL,
    `sourceType` VARCHAR(20) NOT NULL,
    `sourceNumber` VARCHAR(20) NOT NULL,
    `sourceDate` DATE NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CustomerItemRate_companyId_idx`(`companyId`),
    UNIQUE INDEX `CustomerItemRate_customerId_itemId_key`(`customerId`, `itemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ImportBatch` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `type` ENUM('CUSTOMERS', 'ITEMS') NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `totalRows` INTEGER NOT NULL,
    `createdRows` INTEGER NOT NULL DEFAULT 0,
    `updatedRows` INTEGER NOT NULL DEFAULT 0,
    `skippedRows` INTEGER NOT NULL DEFAULT 0,
    `undoneAt` DATETIME(3) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ImportBatch_companyId_createdAt_idx`(`companyId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Enquiry` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(13) NULL,
    `requirement` TEXT NULL,
    `source` ENUM('WHATSAPP', 'PHONE', 'WALK_IN', 'INDIAMART', 'REFERENCE', 'OTHER') NOT NULL,
    `status` ENUM('NEW', 'QUOTED', 'WON', 'LOST') NOT NULL DEFAULT 'NEW',
    `lostReason` ENUM('PRICE_HIGH', 'BOUGHT_ELSEWHERE', 'NO_REPLY', 'DELIVERY_TIME', 'QUALITY', 'OTHER') NULL,
    `lostNote` VARCHAR(500) NULL,
    `customerId` VARCHAR(191) NULL,
    `assignedToId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Enquiry_companyId_status_createdAt_idx`(`companyId`, `status`, `createdAt`),
    INDEX `Enquiry_companyId_phone_idx`(`companyId`, `phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FollowUp` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `enquiryId` VARCHAR(191) NULL,
    `quotationId` VARCHAR(191) NULL,
    `invoiceId` VARCHAR(191) NULL,
    `note` VARCHAR(500) NOT NULL,
    `dueDate` DATE NOT NULL,
    `status` ENUM('OPEN', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `outcome` TEXT NULL,
    `doneAt` DATETIME(3) NULL,
    `assignedToId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `isAuto` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FollowUp_companyId_status_dueDate_idx`(`companyId`, `status`, `dueDate`),
    INDEX `FollowUp_companyId_assignedToId_status_dueDate_idx`(`companyId`, `assignedToId`, `status`, `dueDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Quotation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `number` VARCHAR(20) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `enquiryId` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'SENT', 'WON', 'LOST') NOT NULL DEFAULT 'DRAFT',
    `currentRevision` INTEGER NOT NULL DEFAULT 1,
    `quoteDate` DATE NOT NULL,
    `validUntil` DATE NULL,
    `grandTotal` DECIMAL(14, 2) NOT NULL,
    `sentAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `lostReason` ENUM('PRICE_HIGH', 'BOUGHT_ELSEWHERE', 'NO_REPLY', 'DELIVERY_TIME', 'QUALITY', 'OTHER') NULL,
    `lostNote` VARCHAR(500) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Quotation_companyId_status_quoteDate_idx`(`companyId`, `status`, `quoteDate`),
    INDEX `Quotation_companyId_customerId_idx`(`companyId`, `customerId`),
    UNIQUE INDEX `Quotation_companyId_number_key`(`companyId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `QuotationVersion` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `quotationId` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL,
    `quoteDate` DATE NOT NULL,
    `validUntil` DATE NULL,
    `language` ENUM('EN', 'TA') NOT NULL,
    `notes` TEXT NULL,
    `terms` TEXT NULL,
    `sentAt` DATETIME(3) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `taxType` ENUM('INTRA_STATE', 'INTER_STATE') NOT NULL,
    `placeOfSupply` CHAR(2) NOT NULL,
    `subTotal` DECIMAL(14, 2) NOT NULL,
    `discountTotal` DECIMAL(14, 2) NOT NULL,
    `taxableTotal` DECIMAL(14, 2) NOT NULL,
    `cgstTotal` DECIMAL(14, 2) NOT NULL,
    `sgstTotal` DECIMAL(14, 2) NOT NULL,
    `igstTotal` DECIMAL(14, 2) NOT NULL,
    `roundOff` DECIMAL(6, 2) NOT NULL,
    `grandTotal` DECIMAL(14, 2) NOT NULL,

    INDEX `QuotationVersion_companyId_idx`(`companyId`),
    UNIQUE INDEX `QuotationVersion_quotationId_revision_key`(`quotationId`, `revision`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `QuotationItem` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `versionId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `hsnCode` VARCHAR(8) NULL,
    `unit` ENUM('PCS', 'KGS', 'MTR', 'DOZ', 'BAG', 'ROL') NOT NULL,
    `qty` DECIMAL(12, 3) NOT NULL,
    `rate` DECIMAL(14, 2) NOT NULL,
    `discountType` ENUM('PERCENT', 'AMOUNT') NULL,
    `discountValue` DECIMAL(14, 2) NULL,
    `discountAmount` DECIMAL(14, 2) NOT NULL,
    `taxableAmount` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `cgstAmount` DECIMAL(14, 2) NOT NULL,
    `sgstAmount` DECIMAL(14, 2) NOT NULL,
    `igstAmount` DECIMAL(14, 2) NOT NULL,
    `lineTotal` DECIMAL(14, 2) NOT NULL,

    INDEX `QuotationItem_versionId_idx`(`versionId`),
    INDEX `QuotationItem_companyId_itemId_idx`(`companyId`, `itemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `number` VARCHAR(20) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `quotationId` VARCHAR(191) NULL,
    `orderDate` DATE NOT NULL,
    `deliveryDate` DATE NULL,
    `buyerPoNumber` VARCHAR(40) NULL,
    `status` ENUM('CONFIRMED', 'IN_PROGRESS', 'READY', 'DISPATCHED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
    `notes` TEXT NULL,
    `cancelReason` VARCHAR(500) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `taxType` ENUM('INTRA_STATE', 'INTER_STATE') NOT NULL,
    `placeOfSupply` CHAR(2) NOT NULL,
    `subTotal` DECIMAL(14, 2) NOT NULL,
    `discountTotal` DECIMAL(14, 2) NOT NULL,
    `taxableTotal` DECIMAL(14, 2) NOT NULL,
    `cgstTotal` DECIMAL(14, 2) NOT NULL,
    `sgstTotal` DECIMAL(14, 2) NOT NULL,
    `igstTotal` DECIMAL(14, 2) NOT NULL,
    `roundOff` DECIMAL(6, 2) NOT NULL,
    `grandTotal` DECIMAL(14, 2) NOT NULL,

    UNIQUE INDEX `Order_quotationId_key`(`quotationId`),
    INDEX `Order_companyId_status_deliveryDate_idx`(`companyId`, `status`, `deliveryDate`),
    INDEX `Order_companyId_customerId_idx`(`companyId`, `customerId`),
    INDEX `Order_companyId_orderDate_idx`(`companyId`, `orderDate`),
    UNIQUE INDEX `Order_companyId_number_key`(`companyId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `hsnCode` VARCHAR(8) NULL,
    `unit` ENUM('PCS', 'KGS', 'MTR', 'DOZ', 'BAG', 'ROL') NOT NULL,
    `qty` DECIMAL(12, 3) NOT NULL,
    `rate` DECIMAL(14, 2) NOT NULL,
    `discountType` ENUM('PERCENT', 'AMOUNT') NULL,
    `discountValue` DECIMAL(14, 2) NULL,
    `discountAmount` DECIMAL(14, 2) NOT NULL,
    `taxableAmount` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `cgstAmount` DECIMAL(14, 2) NOT NULL,
    `sgstAmount` DECIMAL(14, 2) NOT NULL,
    `igstAmount` DECIMAL(14, 2) NOT NULL,
    `lineTotal` DECIMAL(14, 2) NOT NULL,
    `invoicedQty` DECIMAL(12, 3) NOT NULL DEFAULT 0,

    INDEX `OrderItem_orderId_idx`(`orderId`),
    INDEX `OrderItem_companyId_itemId_idx`(`companyId`, `itemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `kind` ENUM('TAX_INVOICE', 'OPENING_BALANCE') NOT NULL DEFAULT 'TAX_INVOICE',
    `number` VARCHAR(20) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `invoiceDate` DATE NOT NULL,
    `dueDate` DATE NOT NULL,
    `status` ENUM('ISSUED', 'CANCELLED') NOT NULL DEFAULT 'ISSUED',
    `language` ENUM('EN', 'TA') NOT NULL,
    `billToName` VARCHAR(191) NOT NULL,
    `billToAddress` TEXT NULL,
    `billToGstin` CHAR(15) NULL,
    `billToStateCode` CHAR(2) NULL,
    `shipToAddress` TEXT NULL,
    `notes` TEXT NULL,
    `terms` TEXT NULL,
    `amountPaid` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `balanceDue` DECIMAL(14, 2) NOT NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelReason` VARCHAR(500) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `taxType` ENUM('INTRA_STATE', 'INTER_STATE') NULL,
    `placeOfSupply` CHAR(2) NULL,
    `subTotal` DECIMAL(14, 2) NOT NULL,
    `discountTotal` DECIMAL(14, 2) NOT NULL,
    `taxableTotal` DECIMAL(14, 2) NOT NULL,
    `cgstTotal` DECIMAL(14, 2) NOT NULL,
    `sgstTotal` DECIMAL(14, 2) NOT NULL,
    `igstTotal` DECIMAL(14, 2) NOT NULL,
    `roundOff` DECIMAL(6, 2) NOT NULL,
    `grandTotal` DECIMAL(14, 2) NOT NULL,

    INDEX `Invoice_companyId_customerId_status_idx`(`companyId`, `customerId`, `status`),
    INDEX `Invoice_companyId_status_dueDate_idx`(`companyId`, `status`, `dueDate`),
    INDEX `Invoice_companyId_invoiceDate_idx`(`companyId`, `invoiceDate`),
    UNIQUE INDEX `Invoice_companyId_kind_number_key`(`companyId`, `kind`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceItem` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `orderItemId` VARCHAR(191) NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `hsnCode` VARCHAR(8) NULL,
    `unit` ENUM('PCS', 'KGS', 'MTR', 'DOZ', 'BAG', 'ROL') NOT NULL,
    `qty` DECIMAL(12, 3) NOT NULL,
    `rate` DECIMAL(14, 2) NOT NULL,
    `discountType` ENUM('PERCENT', 'AMOUNT') NULL,
    `discountValue` DECIMAL(14, 2) NULL,
    `discountAmount` DECIMAL(14, 2) NOT NULL,
    `taxableAmount` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `cgstAmount` DECIMAL(14, 2) NOT NULL,
    `sgstAmount` DECIMAL(14, 2) NOT NULL,
    `igstAmount` DECIMAL(14, 2) NOT NULL,
    `lineTotal` DECIMAL(14, 2) NOT NULL,

    INDEX `InvoiceItem_invoiceId_idx`(`invoiceId`),
    INDEX `InvoiceItem_companyId_itemId_idx`(`companyId`, `itemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `number` VARCHAR(20) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `paymentDate` DATE NOT NULL,
    `mode` ENUM('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE') NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `tdsAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `unallocated` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `status` ENUM('CLEARED', 'PENDING', 'BOUNCED', 'CANCELLED') NOT NULL DEFAULT 'CLEARED',
    `clearedOn` DATE NULL,
    `reference` VARCHAR(60) NULL,
    `note` VARCHAR(500) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelReason` VARCHAR(500) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Payment_companyId_customerId_idx`(`companyId`, `customerId`),
    INDEX `Payment_companyId_status_clearedOn_idx`(`companyId`, `status`, `clearedOn`),
    INDEX `Payment_companyId_paymentDate_idx`(`companyId`, `paymentDate`),
    UNIQUE INDEX `Payment_companyId_number_key`(`companyId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentAllocation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `paymentId` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PaymentAllocation_companyId_invoiceId_idx`(`companyId`, `invoiceId`),
    UNIQUE INDEX `PaymentAllocation_paymentId_invoiceId_key`(`paymentId`, `invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cheque` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `paymentId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `chequeNumber` VARCHAR(10) NOT NULL,
    `bankName` VARCHAR(100) NOT NULL,
    `chequeDate` DATE NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `status` ENUM('RECEIVED', 'DEPOSITED', 'CLEARED', 'BOUNCED') NOT NULL DEFAULT 'RECEIVED',
    `depositedOn` DATE NULL,
    `clearedOn` DATE NULL,
    `bouncedOn` DATE NULL,
    `bounceReason` VARCHAR(200) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Cheque_paymentId_key`(`paymentId`),
    INDEX `Cheque_companyId_status_chequeDate_idx`(`companyId`, `status`, `chequeDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PublicLink` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `token` VARCHAR(64) NOT NULL,
    `type` ENUM('QUOTATION', 'INVOICE', 'STATEMENT') NOT NULL,
    `quotationVersionId` VARCHAR(191) NULL,
    `invoiceId` VARCHAR(191) NULL,
    `customerId` VARCHAR(191) NULL,
    `language` ENUM('EN', 'TA') NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `viewCount` INTEGER NOT NULL DEFAULT 0,
    `lastViewedAt` DATETIME(3) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PublicLink_token_key`(`token`),
    INDEX `PublicLink_companyId_type_idx`(`companyId`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MessageTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `key` ENUM('QUOTATION_SEND', 'INVOICE_SEND', 'PAYMENT_REMINDER', 'DAILY_SUMMARY') NOT NULL,
    `language` ENUM('EN', 'TA') NOT NULL,
    `body` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MessageTemplate_companyId_key_language_key`(`companyId`, `key`, `language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CompanyLogo` ADD CONSTRAINT `CompanyLogo_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentSequence` ADD CONSTRAINT `DocumentSequence_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ActivityLog` ADD CONSTRAINT `ActivityLog_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ActivityLog` ADD CONSTRAINT `ActivityLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Customer` ADD CONSTRAINT `Customer_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Customer` ADD CONSTRAINT `Customer_importBatchId_fkey` FOREIGN KEY (`importBatchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Customer` ADD CONSTRAINT `Customer_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerTag` ADD CONSTRAINT `CustomerTag_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerTag` ADD CONSTRAINT `CustomerTag_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Item` ADD CONSTRAINT `Item_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Item` ADD CONSTRAINT `Item_importBatchId_fkey` FOREIGN KEY (`importBatchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerItemRate` ADD CONSTRAINT `CustomerItemRate_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerItemRate` ADD CONSTRAINT `CustomerItemRate_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerItemRate` ADD CONSTRAINT `CustomerItemRate_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ImportBatch` ADD CONSTRAINT `ImportBatch_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ImportBatch` ADD CONSTRAINT `ImportBatch_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FollowUp` ADD CONSTRAINT `FollowUp_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quotation` ADD CONSTRAINT `Quotation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quotation` ADD CONSTRAINT `Quotation_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quotation` ADD CONSTRAINT `Quotation_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quotation` ADD CONSTRAINT `Quotation_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationVersion` ADD CONSTRAINT `QuotationVersion_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationVersion` ADD CONSTRAINT `QuotationVersion_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationVersion` ADD CONSTRAINT `QuotationVersion_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationItem` ADD CONSTRAINT `QuotationItem_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationItem` ADD CONSTRAINT `QuotationItem_versionId_fkey` FOREIGN KEY (`versionId`) REFERENCES `QuotationVersion`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuotationItem` ADD CONSTRAINT `QuotationItem_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `OrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAllocation` ADD CONSTRAINT `PaymentAllocation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAllocation` ADD CONSTRAINT `PaymentAllocation_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `Payment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAllocation` ADD CONSTRAINT `PaymentAllocation_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cheque` ADD CONSTRAINT `Cheque_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cheque` ADD CONSTRAINT `Cheque_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `Payment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cheque` ADD CONSTRAINT `Cheque_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicLink` ADD CONSTRAINT `PublicLink_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicLink` ADD CONSTRAINT `PublicLink_quotationVersionId_fkey` FOREIGN KEY (`quotationVersionId`) REFERENCES `QuotationVersion`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicLink` ADD CONSTRAINT `PublicLink_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicLink` ADD CONSTRAINT `PublicLink_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicLink` ADD CONSTRAINT `PublicLink_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MessageTemplate` ADD CONSTRAINT `MessageTemplate_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
