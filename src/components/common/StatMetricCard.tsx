import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

export interface StatMetricCardProps {
  label: string;
  value: string | number;
  helperText?: string;
  badgeLabel?: string;
  badgeVariant?: 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'purple';
}

export function StatMetricCard({
  label,
  value,
  helperText,
  badgeLabel,
  badgeVariant = 'neutral',
}: StatMetricCardProps) {
  return (
    <Card padding={4}>
      <VStack gap={2}>
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <Text size="sm" color="secondary" weight="medium">
            {label}
          </Text>
          {badgeLabel && <Badge label={badgeLabel} variant={badgeVariant} />}
        </HStack>
        <Heading level={2}>{value}</Heading>
        {helperText && (
          <Text size="xsm" color="secondary">
            {helperText}
          </Text>
        )}
      </VStack>
    </Card>
  );
}
