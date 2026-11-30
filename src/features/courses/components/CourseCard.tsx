import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { courseLevelLabelMap, courseStatusLabelMap } from '@/lib/formatters';
import type { CourseProgressSummary, CourseSummary } from '@/types/dto.types';

export interface CourseCardProps {
  course: CourseSummary;
  progress?: CourseProgressSummary;
  showEditorialStatus?: boolean;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

const statusVariantMap = {
  published: 'success',
  draft: 'warning',
  archived: 'neutral',
} as const;

const accentColorVariantMap: Record<string, 'purple' | 'teal' | 'blue' | 'cyan' | 'pink' | 'green' | 'orange' | 'neutral'> = {
  purple: 'purple',
  teal: 'teal',
  blue: 'blue',
  cyan: 'cyan',
  pink: 'pink',
  green: 'green',
  orange: 'orange',
  gray: 'neutral',
};

export function CourseCard({
  course,
  progress,
  showEditorialStatus = false,
  actionLabel = 'Ver detalhes',
  actionHref,
  onAction,
}: CourseCardProps) {
  const targetHref = actionHref ?? `/cursos/${course.slug}`;
  const cardVariant = accentColorVariantMap[course.thumbnailAccent] ?? 'purple';

  return (
    <Card padding={4}>
      <VStack gap={3} height="100%" vAlign="between">
        <VStack gap={3}>
          <Section variant="muted" padding={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Badge label={course.categoryName} variant={cardVariant} />
              <HStack gap={1}>
                <Badge label={courseLevelLabelMap[course.level]} variant="neutral" />
                {showEditorialStatus && (
                  <Badge
                    label={courseStatusLabelMap[course.status]}
                    variant={statusVariantMap[course.status]}
                  />
                )}
              </HStack>
            </HStack>
          </Section>

          <VStack gap={1}>
            <Heading level={3} maxLines={2}>
              {course.title}
            </Heading>
            <Text size="sm" color="secondary" maxLines={2}>
              {course.subtitle}
            </Text>
          </VStack>

          <HStack gap={2} wrap="wrap">
            <Text size="xsm" color="secondary">
              Por{' '}
              <Link href={`/professores/${course.teacherId}`} size="xsm">
                {course.teacherName}
              </Link>
            </Text>
            <Text size="xsm" color="secondary">
              • {course.estimatedHours}h • {course.lessonsCount} aulas
            </Text>
          </HStack>
        </VStack>

        <VStack gap={2}>
          {progress && (
            <ProgressBar
              label={`Progresso em ${course.title}`}
              isLabelHidden
              value={progress.percentage}
              hasValueLabel
              variant={progress.isCompleted ? 'success' : 'accent'}
            />
          )}

          <HStack hAlign="between" vAlign="center" gap={2}>
            <Text size="xsm" color="secondary">
              {course.enrolledStudentsCount} aluno(s)
            </Text>
            {onAction ? (
              <Button size="sm" variant="primary" label={actionLabel} onClick={onAction} />
            ) : (
              <Button size="sm" variant="primary" label={actionLabel} href={targetHref} />
            )}
          </HStack>
        </VStack>
      </VStack>
    </Card>
  );
}
