import type { CourseMaterial, SimulatedFileAsset } from '@/types/domain.types';
import type { FileMetadataInput, FileValidationPolicy, FileValidationResult } from '@/types/dto.types';

/**
 * Contrato de manipulacao de arquivos e materiais de aula.
 * Etapa 1: implementado por MockFileService (validacao local e preview simulado).
 * PLANEJADO PARA A ETAPA 2: sera implementado por SupabaseFileService usando Supabase Storage.
 */
export interface FileService {
  validateFile(file: FileMetadataInput, policy?: FileValidationPolicy): FileValidationResult;
  simulateUpload(
    file: FileMetadataInput,
    onProgress?: (percent: number) => void,
  ): Promise<SimulatedFileAsset>;
  attachMaterialToLesson(lessonId: string, asset: SimulatedFileAsset, title?: string): Promise<CourseMaterial>;
  removeMaterial(materialId: string): Promise<void>;
  simulateDownload(materialId: string): Promise<{ filename: string; simulatedUrl: string; notice: string }>;
}
