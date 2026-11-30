import type { ReactNode } from 'react';
import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

export interface BreadcrumbLink {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbLink[];
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, breadcrumbs, actions }: PageHeaderProps) {
  return (
    <VStack gap={2}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs variant="supporting">
          {breadcrumbs.map((item, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <BreadcrumbItem
                key={`${item.label}-${idx}`}
                href={isLast ? undefined : item.href}
                isCurrent={isLast}
              >
                {item.label}
              </BreadcrumbItem>
            );
          })}
        </Breadcrumbs>
      )}
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{title}</Heading>
          {subtitle && (
            <Text color="secondary" size="base">
              {subtitle}
            </Text>
          )}
        </VStack>
        {actions && <HStack gap={2} wrap="wrap">{actions}</HStack>}
      </HStack>
    </VStack>
  );
}
