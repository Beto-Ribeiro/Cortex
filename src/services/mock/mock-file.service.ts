import type { FileService } from '@/services/contracts/file.service';
import type { CourseMaterial, SimulatedFileAsset } from '@/types/domain.types';
import type {
  FileMetadataInput,
  FileValidationPolicy,
  FileValidationResult,
} from '@/types/dto.types';
import { mockStorage } from './mock-storage.adapter';

const DEFAULT_POLICY: FileValidationPolicy = {
  maxSizeBytes: 25 * 1024 * 1024, // 25 MB
  allowedExtensions: ['.pdf', '.md', '.txt', '.zip', '.pptx', '.png', '.jpg', '.jpeg'],
};

export class MockFileService implements FileService {
  validateFile(
    file: FileMetadataInput,
    policy: FileValidationPolicy = DEFAULT_POLICY,
  ): FileValidationResult {
    if (!file.name.trim()) {
      return { isValid: false, errorMessage: 'Selecione um arquivo válido.' };
    }
    if (file.size <= 0) {
      return { isValid: false, errorMessage: 'O arquivo selecionado está vazio.' };
    }
    if (file.size > policy.maxSizeBytes) {
      const mb = Math.round(policy.maxSizeBytes / (1024 * 1024));
      return {
        isValid: false,
        errorMessage: `O arquivo excede o limite máximo simulado de ${mb} MB.`,
      };
    }

    const lower = file.name.toLowerCase();
    const hasValidExt = policy.allowedExtensions.some((ext) => lower.endsWith(ext));
    if (!hasValidExt) {
      return {
        isValid: false,
        errorMessage: `Formato não permitido. Aceitos: ${policy.allowedExtensions.join(', ')}.`,
      };
    }

    return { isValid: true };
  }

  async simulateUpload(
    file: FileMetadataInput,
    onProgress?: (percent: number) => void,
  ): Promise<SimulatedFileAsset> {
    const validation = this.validateFile(file);
    if (!validation.isValid) {
      throw new Error(validation.errorMessage ?? 'Arquivo inválido.');
    }

    const steps = [25, 60, 90, 100];
    for (const pct of steps) {
      onProgress?.(pct);
      await new Promise((resolve) => setTimeout(resolve, 45));
    }

    return {
      id: mockStorage.generateId('file'),
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      previewUrl: file.previewObjectUrl,
      uploadedAt: new Date().toISOString(),
      isSimulated: true,
    };
  }

  async attachMaterialToLesson(
    lessonId: string,
    asset: SimulatedFileAsset,
    title?: string,
  ): Promise<CourseMaterial> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const lesson = state.lessons.find((l) => l.id === lessonId);
    if (!lesson) throw new Error('Aula não encontrada para anexar material.');

    const material: CourseMaterial = {
      id: mockStorage.generateId('mat'),
      lessonId,
      title: title?.trim() || asset.filename,
      filename: asset.filename,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      previewUrl: asset.previewUrl,
      isSimulated: true,
      createdAt: asset.uploadedAt,
    };

    lesson.materials.push(material);
    mockStorage.commit();
    return { ...material };
  }

  async removeMaterial(materialId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    for (const lesson of state.lessons) {
      lesson.materials = lesson.materials.filter((m) => m.id !== materialId);
    }
    mockStorage.commit();
  }

  async simulateDownload(
    materialId: string,
  ): Promise<{ filename: string; simulatedUrl: string; notice: string }> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    for (const lesson of state.lessons) {
      const mat = lesson.materials.find((m) => m.id === materialId);
      if (mat) {
        return {
          filename: mat.filename,
          simulatedUrl: mat.previewUrl ?? `demo://cortex-storage/${mat.filename}`,
          notice: `Download simulado de "${mat.filename}" (Modo Demonstração — armazenamento real no Supabase Storage planejado para a Etapa 2).`,
        };
      }
    }
    throw new Error('Material não encontrado.');
  }
}
