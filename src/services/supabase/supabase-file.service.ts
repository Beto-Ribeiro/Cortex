import { getSupabaseClient } from '@/lib/supabase';
import { formatFileSize } from '@/lib/formatters';
import type { FileService } from '@/services/contracts/file.service';
import type { CourseMaterial, UploadedFileAsset } from '@/types/domain.types';
import type {
  FileMetadataInput,
  FileValidationPolicy,
  FileValidationResult,
} from '@/types/dto.types';

const STORAGE_BUCKET = 'course-materials';

const DEFAULT_VALIDATION_POLICY: FileValidationPolicy = {
  maxSizeBytes: 25 * 1024 * 1024, // 25 MB
  allowedExtensions: [
    '.pdf',
    '.md',
    '.txt',
    '.zip',
    '.pptx',
    '.docx',
    '.xlsx',
    '.csv',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.mp4',
  ],
};

export class SupabaseFileService implements FileService {
  validateFile(file: FileMetadataInput, policy?: FileValidationPolicy): FileValidationResult {
    const activePolicy = policy ?? DEFAULT_VALIDATION_POLICY;
    const trimmedName = file.name.trim();

    if (!trimmedName) {
      return { isValid: false, errorMessage: 'O arquivo precisa ter um nome válido.' };
    }

    if (file.size <= 0) {
      return { isValid: false, errorMessage: 'O arquivo selecionado está vazio.' };
    }

    if (file.size > activePolicy.maxSizeBytes) {
      return {
        isValid: false,
        errorMessage: `O arquivo excede o tamanho máximo permitido (${formatFileSize(
          activePolicy.maxSizeBytes,
        )}).`,
      };
    }

    const dotIdx = trimmedName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? trimmedName.slice(dotIdx).toLowerCase() : '';
    if (!ext || !activePolicy.allowedExtensions.includes(ext)) {
      return {
        isValid: false,
        errorMessage: `Formato "${ext || 'desconhecido'}" não permitido. Use: ${activePolicy.allowedExtensions.join(
          ', ',
        )}.`,
      };
    }

    return { isValid: true };
  }

  async uploadMaterialFile(
    file: FileMetadataInput,
    onProgress?: (percent: number) => void,
  ): Promise<UploadedFileAsset> {
    const validation = this.validateFile(file);
    if (!validation.isValid) {
      throw new Error(validation.errorMessage ?? 'Arquivo inválido.');
    }

    if (!file.file) {
      throw new Error('Selecione um arquivo válido para enviar ao Supabase Storage.');
    }

    const supabase = getSupabaseClient();
    onProgress?.(20);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `materials/${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeName}`;

    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, file.file, {
        cacheControl: '3600',
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (error) {
      throw new Error(`Falha ao enviar arquivo ao Supabase Storage: ${error.message}`);
    }

    onProgress?.(90);
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    onProgress?.(100);

    return {
      id: storagePath,
      storagePath,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      publicUrl: pub.publicUrl,
      uploadedAt: new Date().toISOString(),
    };
  }

  async attachMaterialToLesson(
    lessonId: string,
    asset: UploadedFileAsset,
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
        storage_path: asset.storagePath,
        preview_url: asset.publicUrl,
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao vincular material à aula: ${error.message}`);
    }

    const row = data as {
      id: string;
      lesson_id: string;
      title: string;
      filename: string;
      mime_type: string;
      size_bytes: number;
      storage_path?: string | null;
      preview_url?: string | null;
      created_at: string;
    };

    return {
      id: row.id,
      lessonId: row.lesson_id,
      title: row.title,
      filename: row.filename,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes) || 0,
      storagePath: row.storage_path ?? undefined,
      downloadUrl: row.preview_url ?? asset.publicUrl,
      createdAt: row.created_at,
    };
  }

  async removeMaterial(materialId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { data: existing } = await supabase
      .from('course_materials')
      .select('storage_path')
      .eq('id', materialId)
      .maybeSingle();

    const storagePath = (existing as { storage_path?: string | null } | null)?.storage_path;
    if (storagePath) {
      await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    }

    const { error } = await supabase.from('course_materials').delete().eq('id', materialId);
    if (error) {
      throw new Error(`Erro ao remover material: ${error.message}`);
    }
  }

  async getMaterialDownloadUrl(
    materialId: string,
  ): Promise<{ filename: string; url: string }> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('course_materials')
      .select('filename, preview_url, storage_path')
      .eq('id', materialId)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao obter link do material: ${error.message}`);
    }

    if (!data) {
      throw new Error('Material não encontrado.');
    }

    const row = data as {
      filename: string;
      preview_url?: string | null;
      storage_path?: string | null;
    };

    if (row.storage_path) {
      const { data: signed } = await supabase.storage
        .from(STORAGE_BUCKET)
        .createSignedUrl(row.storage_path, 3600);

      if (signed?.signedUrl) {
        return { filename: row.filename, url: signed.signedUrl };
      }

      const { data: pub } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(row.storage_path);

      if (pub.publicUrl) {
        return { filename: row.filename, url: pub.publicUrl };
      }
    }

    if (row.preview_url) {
      return { filename: row.filename, url: row.preview_url };
    }

    throw new Error('O arquivo deste material ainda não possui URL disponível no Storage.');
  }
}
