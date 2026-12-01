import { Badge } from '@astryxdesign/core/Badge';
import { HStack } from '@astryxdesign/core/HStack';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { useAuth } from '@/features/auth/context/AuthContext';

export function PlatformMaintenanceBanner() {
  const { platformSettings } = useAuth();

  if (
    !platformSettings?.isMaintenanceBannerEnabled ||
    !platformSettings.maintenanceBannerMessage.trim()
  ) {
    return null;
  }

  return (
    <Section variant="muted" paddingBlock={1.5} paddingInline={4} dividers={['bottom']}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge label="Aviso" variant="warning" />
        <Text size="sm" weight="medium">
          {platformSettings.maintenanceBannerMessage}
        </Text>
      </HStack>
    </Section>
  );
}
