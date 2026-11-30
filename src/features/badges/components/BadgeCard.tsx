import { Badge as AstryxBadge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { formatDatePtBr } from '@/lib/formatters';
import type { StudentBadgeStatus } from '@/types/dto.types';

const rarityLabelMap = {
  common: 'Comum',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Lendário',
} as const;

const rarityVariantMap = {
  common: 'neutral',
  rare: 'info',
  epic: 'purple',
  legendary: 'warning',
} as const;

export function BadgeCard({ item }: { item: StudentBadgeStatus }) {
  const { badge, isUnlocked, awardedAt, progressCurrent, progressTarget, progressPercent } = item;

  return (
    <Card padding={4} variant={isUnlocked ? 'default' : 'muted'}>
      <VStack gap={3} height="100%" vAlign="between">
        <VStack gap={2}>
          <HStack hAlign="between" vAlign="center" gap={2}>
            <HStack gap={2} vAlign="center">
              <Icon
                icon={isUnlocked ? 'success' : 'clock'}
                size="lg"
                color={isUnlocked ? 'success' : 'disabled'}
              />
              <AstryxBadge
                label={rarityLabelMap[badge.rarity]}
                variant={rarityVariantMap[badge.rarity]}
              />
            </HStack>
            <AstryxBadge
              label={isUnlocked ? 'Conquistado' : 'Bloqueado'}
              variant={isUnlocked ? 'success' : 'neutral'}
            />
          </HStack>

          <Heading level={3}>{badge.title}</Heading>
          <Text size="sm" color="secondary">
            {badge.description}
          </Text>
        </VStack>

        <VStack gap={1}>
          {isUnlocked ? (
            <Text size="xsm" color="accent" weight="medium">
              Desbloqueado em {formatDatePtBr(awardedAt)} (Simulado)
            </Text>
          ) : (
            <>
              <ProgressBar
                label={`Progresso para ${badge.title}`}
                isLabelHidden
                value={progressPercent}
                hasValueLabel
              />
              <Text size="xsm" color="secondary">
                Requisito: {progressCurrent} de {progressTarget}
              </Text>
            </>
          )}
        </VStack>
      </VStack>
    </Card>
  );
}
