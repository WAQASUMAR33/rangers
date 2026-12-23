-- DropIndex
DROP INDEX `classes_code_academicYearId_key` ON `classes`;

-- AlterTable
ALTER TABLE `classes` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `exams` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `fee_structures` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `fee_vouchers` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `school_circulars` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `students` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `teachers` ADD COLUMN `campusId` INTEGER NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `campusId` INTEGER NULL;

-- CreateTable
CREATE TABLE `head_offices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(180) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `registrationNo` VARCHAR(80) NULL,
    `directorName` VARCHAR(150) NULL,
    `email` VARCHAR(150) NULL,
    `phone` VARCHAR(40) NULL,
    `website` VARCHAR(200) NULL,
    `address` TEXT NULL,
    `city` VARCHAR(100) NULL,
    `province` VARCHAR(100) NULL,
    `logoUrl` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `head_offices_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `campuses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `headOfficeId` INTEGER NOT NULL,
    `name` VARCHAR(180) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `campusType` VARCHAR(30) NOT NULL DEFAULT 'COMBINED',
    `principalName` VARCHAR(150) NULL,
    `email` VARCHAR(150) NULL,
    `phone` VARCHAR(40) NULL,
    `address` TEXT NULL,
    `city` VARCHAR(100) NULL,
    `capacity` INTEGER NOT NULL DEFAULT 1000,
    `isHeadOffice` BOOLEAN NOT NULL DEFAULT false,
    `establishedDate` DATE NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `campuses_code_key`(`code`),
    INDEX `campuses_headOfficeId_idx`(`headOfficeId`),
    INDEX `campuses_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `classes_campusId_idx` ON `classes`(`campusId`);

-- CreateIndex
CREATE UNIQUE INDEX `classes_code_academicYearId_campusId_key` ON `classes`(`code`, `academicYearId`, `campusId`);

-- CreateIndex
CREATE INDEX `exams_campusId_idx` ON `exams`(`campusId`);

-- CreateIndex
CREATE INDEX `fee_structures_campusId_idx` ON `fee_structures`(`campusId`);

-- CreateIndex
CREATE INDEX `fee_vouchers_campusId_idx` ON `fee_vouchers`(`campusId`);

-- CreateIndex
CREATE INDEX `school_circulars_campusId_idx` ON `school_circulars`(`campusId`);

-- CreateIndex
CREATE INDEX `students_campusId_idx` ON `students`(`campusId`);

-- CreateIndex
CREATE INDEX `teachers_campusId_idx` ON `teachers`(`campusId`);

-- CreateIndex
CREATE INDEX `users_campusId_idx` ON `users`(`campusId`);

-- AddForeignKey
ALTER TABLE `campuses` ADD CONSTRAINT `campuses_headOfficeId_fkey` FOREIGN KEY (`headOfficeId`) REFERENCES `head_offices`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `classes` ADD CONSTRAINT `classes_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `teachers` ADD CONSTRAINT `teachers_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `students` ADD CONSTRAINT `students_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exams` ADD CONSTRAINT `exams_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fee_structures` ADD CONSTRAINT `fee_structures_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fee_vouchers` ADD CONSTRAINT `fee_vouchers_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `school_circulars` ADD CONSTRAINT `school_circulars_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

