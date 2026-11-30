import type { ReactNode } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';

export interface DataStateWrapperProps {
  isLoading: boolean;
  error?: string | null;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRetry?: () => void;
  skeletonCount?: number;
  children: ReactNode;
}

export function DataStateWrapper({
  isLoading,
  error,
  isEmpty = false,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Não há itens para exibir com os critérios atuais.',
  emptyAction,
  onRetry,
  skeletonCount = 3,
  children,
}: DataStateWrapperProps) {
  if (isLoading) {
    return (
      <Grid columns={{ minWidth: 260 }} gap={4}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <Card key={idx} padding={4}>
            <VStack gap={3}>
              <Skeleton width="100%" height={120} />
              <Skeleton width="70%" height={20} />
              <Skeleton width="90%" height={14} />
              <Skeleton width="45%" height={14} />
            </VStack>
          </Card>
        ))}
      </Grid>
    );
  }

  if (error) {
    return (
      <Banner
        status="error"
        title="Não foi possível carregar os dados"
        description={error}
        endContent={
          onRetry ? (
            <Button variant="secondary" size="sm" label="Tentar novamente" onClick={onRetry} />
          ) : undefined
        }
      />
    );
  }

  if (isEmpty) {
    return (
      <EmptyState
        icon={<Icon icon="search" size="lg" color="secondary" />}
        title={emptyTitle}
        description={emptyDescription}
        actions={emptyAction}
      />
    );
  }

  return <>{children}</>;
}
