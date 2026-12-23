-- AlterTable
ALTER TABLE `classes` ADD COLUMN `sectionHeadId` INTEGER NULL;

-- CreateTable
CREATE TABLE `section_heads` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `fullName` VARCHAR(150) NOT NULL,
    `email` VARCHAR(150) NULL,
    `phone` VARCHAR(40) NULL,
    `description` VARCHAR(255) NULL,
    `teacherId` INTEGER NULL,
    `campusId` INTEGER NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `section_heads_code_key`(`code`),
    INDEX `section_heads_campusId_idx`(`campusId`),
    INDEX `section_heads_teacherId_idx`(`teacherId`),
    INDEX `section_heads_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `classes_sectionHeadId_idx` ON `classes`(`sectionHeadId`);

-- AddForeignKey
ALTER TABLE `section_heads` ADD CONSTRAINT `section_heads_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `section_heads` ADD CONSTRAINT `section_heads_campusId_fkey` FOREIGN KEY (`campusId`) REFERENCES `campuses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `classes` ADD CONSTRAINT `classes_sectionHeadId_fkey` FOREIGN KEY (`sectionHeadId`) REFERENCES `section_heads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
