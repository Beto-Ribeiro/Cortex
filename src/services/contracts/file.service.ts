import type { CourseMaterial, UploadedFileAsset } from '@/types/domain.types';
import type {
  FileMetadataInput,
  FileValidationPolicy,
  FileValidationResult,
} from '@/types/dto.types';

export interface FileService {
  validateFile(file: FileMetadataInput, policy?: FileValidationPolicy): FileValidationResult;
  uploadMaterialFile(
    file: FileMetadataInput,
    onProgress?: (percent: number) => void,
  ): Promise<UploadedFileAsset>;
  attachMaterialToLesson(
    lessonId: string,
    asset: UploadedFileAsset,
    title?: string,
  ): Promise<CourseMaterial>;
  removeMaterial(materialId: string): Promise<void>;
  getMaterialDownloadUrl(materialId: string): Promise<{ filename: string; url: string }>;
}
