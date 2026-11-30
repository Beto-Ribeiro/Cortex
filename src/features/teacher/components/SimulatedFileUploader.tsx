import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { formatFileSize } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { CourseMaterial } from '@/types/domain.types';

export interface SimulatedFileUploaderProps {
  lessonId: string;
  materials: CourseMaterial[];
  onMaterialAdded: (material: CourseMaterial) => void;
  onMaterialRemoved: (materialId: string) => void;
}

export function SimulatedFileUploader({
  lessonId,
  materials,
  onMaterialAdded,
  onMaterialRemoved,
}: SimulatedFileUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  function handleFileChange(files: File | File[] | null) {
    const file = Array.isArray(files) ? files[0] ?? null : files;
    setSelectedFile(file);
    setErrorMsg(null);
    setPreviewInfo(null);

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
    setPreviewInfo(
      `Selecionado localmente: ${file.name} (${formatFileSize(file.size)}) — pronto para simulação.`,
    );
  }

  async function handleSimulateUpload() {
    if (!selectedFile) {
      setErrorMsg('Escolha um arquivo antes de simular o anexo.');
      return;
    }

    setErrorMsg(null);
    setIsUploading(true);
    setUploadPercent(0);

    try {
      const previewUrl =
        selectedFile.type.startsWith('image/') && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(selectedFile)
          : undefined;

      const asset = await services.files.simulateUpload(
        {
          name: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
          previewObjectUrl: previewUrl,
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
      setPreviewInfo('Material anexado localmente no modo demonstração (nenhum arquivo foi enviado ao servidor).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro na validação do arquivo.');
    } finally {
      setIsUploading(false);
      setUploadPercent(null);
    }
  }

  async function handleRemove(materialId: string) {
    await services.files.removeMaterial(materialId);
    onMaterialRemoved(materialId);
  }

  return (
    <VStack gap={3}>
      <Banner
        status="info"
        title="Upload Simulado (Etapa 1)"
        description="Validação e preview executados apenas no navegador. O envio real ao Supabase Storage está planejado para a Etapa 2."
      />

      <FileInput
        label="Selecionar material complementar"
        description="Formatos aceitos: .pdf, .md, .txt, .zip, .pptx, .png, .jpg (máx. 25 MB)"
        accept=".pdf,.md,.txt,.zip,.pptx,.png,.jpg,.jpeg"
        mode="dropzone"
        value={selectedFile}
        onChange={handleFileChange}
        status={errorMsg ? { type: 'error', message: errorMsg } : undefined}
      />

      {previewInfo && !errorMsg && (
        <Text size="sm" color="secondary">
          {previewInfo}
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
            label="Simular Anexo na Aula"
            isLoading={isUploading}
            isDisabled={isUploading}
            onClick={() => void handleSimulateUpload()}
          />
        </HStack>
      )}

      {uploadPercent !== null && (
        <ProgressBar
          label="Progresso simulado do upload"
          value={uploadPercent}
          hasValueLabel
        />
      )}

      {materials.length > 0 && (
        <List>
          {materials.map((mat) => (
            <ListItem
              key={mat.id}
              label={mat.title}
              description={`${mat.filename} • ${formatFileSize(mat.sizeBytes)} • Simulado`}
              endContent={
                <Button
                  size="sm"
                  variant="destructive"
                  label="Remover"
                  onClick={() => void handleRemove(mat.id)}
                />
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
