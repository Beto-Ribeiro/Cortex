import { getSupabaseClient } from '@/lib/supabase';
import type { FileService } from '@/services/contracts/file.service';
import { MockFileService } from '@/services/mock/mock-file.service';
import type { CourseMaterial, SimulatedFileAsset } from '@/types/domain.types';
import type {
  FileMetadataInput,
  FileValidationPolicy,
  FileValidationResult,
} from '@/types/dto.types';
import { isSchemaMissingError, markSchemaMissingNotice } from './supabase-fallback';

const STORAGE_BUCKET = 'course-materials';

export class SupabaseFileService implements FileService {
  private fallback = new MockFileService();

  validateFile(file: FileMetadataInput, policy?: FileValidationPolicy): FileValidationResult {
    return this.fallback.validateFile(file, policy);
  }

  async simulateUpload(
    file: FileMetadataInput,
    onProgress?: (percent: number) => void,
  ): Promise<SimulatedFileAsset> {
    const validation = this.validateFile(file);
    if (!validation.isValid) {
      throw new Error(validation.errorMessage ?? 'Arquivo inválido.');
    }

    if (!file.file) {
      return this.fallback.simulateUpload(file, onProgress);
    }

    const supabase = getSupabaseClient();
    onProgress?.(25);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `materials/${Date.now()}-${safeName}`;

    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, file.file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      throw new Error(`Erro no upload para o Supabase Storage: ${error.message}`);
    }

    onProgress?.(90);
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    onProgress?.(100);

    return {
      id: storagePath,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      previewUrl: pub.publicUrl,
      uploadedAt: new Date().toISOString(),
      isSimulated: true,
    };
  }

  async attachMaterialToLesson(
    lessonId: string,
    asset: SimulatedFileAsset,
    title?: string,
  ): Promise<CourseMaterial> {
    const supabase = getSupabaseClient();
    const id = `mat-${crypto.randomUUID().slice(0, 8)}`;

    const { data, error } = await supabase
      .from('course_materials')
      .insert({
        id,
        lesson_id: lessonId,
        title: title?.trim() || asset.filename,
        filename: asset.filename,
        mime_type: asset.mimeType,
        size_bytes: asset.sizeBytes,
        storage_path: asset.id,
        preview_url: asset.previewUrl ?? null,
      })
      .select('*')
      .single();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.attachMaterialToLesson(lessonId, asset, title);
      }
      throw new Error(error.message);
    }

    const row = data as {
      id: string;
      lesson_id: string;
      title: string;
      filename: string;
      mime_type: string;
      size_bytes: number;
      preview_url?: string | null;
      created_at: string;
    };

    return {
      id: row.id,
      lessonId: row.lesson_id,
      title: row.title,
      filename: row.filename,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      previewUrl: row.preview_url ?? undefined,
      isSimulated: true,
      createdAt: row.created_at,
    };
  }

  async removeMaterial(materialId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('course_materials').delete().eq('id', materialId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.removeMaterial(materialId);
      }
      throw new Error(error.message);
    }
  }

  async simulateDownload(
    materialId: string,
  ): Promise<{ filename: string; simulatedUrl: string; notice: string }> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('course_materials')
      .select('filename, preview_url, storage_path')
      .eq('id', materialId)
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.simulateDownload(materialId);
      }
      throw new Error(error.message);
    }

    if (!data) {
      return this.fallback.simulateDownload(materialId);
    }

    const row = data as { filename: string; preview_url?: string | null; storage_path?: string | null };
    const url =
      row.preview_url ??
      (row.storage_path
        ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(row.storage_path).data.publicUrl
        : '');

    return {
      filename: row.filename,
      simulatedUrl: url,
      notice: url
        ? `Arquivo "${row.filename}" pronto no Supabase Storage.`
        : `Material "${row.filename}" localizado no banco Supabase.`,
    };
  }
}
