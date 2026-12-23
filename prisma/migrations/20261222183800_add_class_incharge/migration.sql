-- AlterTable
ALTER TABLE `classes` ADD COLUMN `classInchargeId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `classes_classInchargeId_idx` ON `classes`(`classInchargeId`);

-- CreateIndex
CREATE UNIQUE INDEX `classes_classInchargeId_academicYearId_key` ON `classes`(`classInchargeId`, `academicYearId`);

-- AddForeignKey
ALTER TABLE `classes` ADD CONSTRAINT `classes_classInchargeId_fkey` FOREIGN KEY (`classInchargeId`) REFERENCES `teachers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
