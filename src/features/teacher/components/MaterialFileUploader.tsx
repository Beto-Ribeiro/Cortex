import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { formatFileSize } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { CourseMaterial } from '@/types/domain.types';

export interface MaterialFileUploaderProps {
  lessonId: string;
  materials: CourseMaterial[];
  onMaterialAdded: (material: CourseMaterial) => void;
  onMaterialRemoved: (materialId: string) => void;
}

export function MaterialFileUploader({
  lessonId,
  materials,
  onMaterialAdded,
  onMaterialRemoved,
}: MaterialFileUploaderProps) {
  const showToast = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusInfo, setStatusInfo] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  function handleFileChange(files: File | File[] | null) {
    const file = Array.isArray(files) ? files[0] ?? null : files;
    setSelectedFile(file);
    setErrorMsg(null);
    setStatusInfo(null);

    if (!file) return;

    const validation = services.files.validateFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });

    if (!validation.isValid) {
      setErrorMsg(validation.errorMessage ?? 'Arquivo inválido.');
      return;
    }

    setCustomTitle(file.name.replace(/\.[^/.]+$/, ''));
    setStatusInfo(`Arquivo pronto para envio: ${file.name} (${formatFileSize(file.size)})`);
  }

  async function handleUpload() {
    if (!selectedFile) {
      setErrorMsg('Selecione um arquivo antes de enviar.');
      return;
    }

    setErrorMsg(null);
    setIsUploading(true);
    setUploadPercent(10);

    try {
      const asset = await services.files.uploadMaterialFile(
        {
          name: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
          file: selectedFile,
        },
        (pct) => setUploadPercent(pct),
      );

      const attached = await services.files.attachMaterialToLesson(
        lessonId,
        asset,
        customTitle || selectedFile.name,
      );
      onMaterialAdded(attached);
      setSelectedFile(null);
      setCustomTitle('');
      setStatusInfo('Material enviado e vinculado à aula com sucesso.');
      showToast({ body: 'Material enviado para o Supabase Storage.', type: 'info' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar arquivo.');
    } finally {
      setIsUploading(false);
      setUploadPercent(null);
    }
  }

  async function handleRemove(materialId: string) {
    try {
      await services.files.removeMaterial(materialId);
      onMaterialRemoved(materialId);
      showToast({ body: 'Material removido da aula.', type: 'info' });
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao remover material.',
        type: 'error',
      });
    }
  }

  return (
    <VStack gap={3}>
      <FileInput
        label="Selecionar material complementar"
        description="Formatos aceitos: .pdf, .md, .txt, .zip, .pptx, .docx, .xlsx, .csv, .png, .jpg, .webp, .mp4 (máx. 25 MB)"
        accept=".pdf,.md,.txt,.zip,.pptx,.docx,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.mp4"
        mode="dropzone"
        value={selectedFile}
        onChange={handleFileChange}
        status={errorMsg ? { type: 'error', message: errorMsg } : undefined}
      />

      {statusInfo && !errorMsg && (
        <Text size="sm" color="secondary">
          {statusInfo}
        </Text>
      )}

      {selectedFile && !errorMsg && (
        <HStack gap={2} vAlign="end" wrap="wrap">
          <TextInput
            label="Título de exibição do material"
            value={customTitle}
            onChange={setCustomTitle}
            placeholder="Ex.: Slides da Aula"
            width={320}
          />
          <Button
            variant="primary"
            label="Enviar e Anexar à Aula"
            isLoading={isUploading}
            isDisabled={isUploading}
            onClick={() => void handleUpload()}
          />
        </HStack>
      )}

      {uploadPercent !== null && (
        <ProgressBar label="Enviando arquivo..." value={uploadPercent} hasValueLabel />
      )}

      {materials.length > 0 && (
        <List hasDividers>
          {materials.map((mat) => (
            <ListItem
              key={mat.id}
              label={mat.title}
              description={`${mat.filename} • ${formatFileSize(mat.sizeBytes)}`}
              endContent={
                <HStack gap={1}>
                  {mat.downloadUrl && (
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Abrir"
                      onClick={() => window.open(mat.downloadUrl, '_blank', 'noopener,noreferrer')}
                    />
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    label="Remover"
                    onClick={() => void handleRemove(mat.id)}
                  />
                </HStack>
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
