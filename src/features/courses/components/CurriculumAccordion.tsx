import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { lessonTypeLabelMap } from '@/lib/formatters';
import type { CourseModule } from '@/types/domain.types';

export interface CurriculumAccordionProps {
  modules: CourseModule[];
  completedLessonIds?: string[];
  canAccessAllLessons?: boolean;
  onSelectLesson?: (lessonId: string) => void;
}

export function CurriculumAccordion({
  modules,
  completedLessonIds = [],
  canAccessAllLessons = false,
  onSelectLesson,
}: CurriculumAccordionProps) {
  const completedSet = new Set(completedLessonIds);

  if (modules.length === 0) {
    return (
      <Text color="secondary" size="sm">
        Este curso ainda não possui módulos cadastrados.
      </Text>
    );
  }

  return (
    <CollapsibleGroup defaultValue={modules[0]?.id}>
      <VStack gap={2}>
        {modules.map((mod) => (
          <Collapsible
            key={mod.id}
            value={mod.id}
            trigger={
              <HStack gap={2} hAlign="between" vAlign="center" width="100%">
                <Text weight="semibold">{mod.title}</Text>
                <Badge label={`${mod.lessons.length} aula(s)`} variant="neutral" />
              </HStack>
            }
          >
            <VStack gap={2} paddingBlockStart={2}>
              {mod.description && (
                <Text size="sm" color="secondary">
                  {mod.description}
                </Text>
              )}
              <List>
                {mod.lessons.map((lesson) => {
                  const isDone = completedSet.has(lesson.id);
                  const canOpen = canAccessAllLessons || lesson.isPreviewFree;
                  return (
                    <ListItem
                      key={lesson.id}
                      label={lesson.title}
                      description={`${lessonTypeLabelMap[lesson.contentType]} • ${lesson.durationMinutes} min${
                        lesson.isUnavailable ? ' • Temporariamente indisponível' : ''
                      }`}
                      startContent={
                        <Icon
                          icon={isDone ? 'success' : lesson.isUnavailable ? 'warning' : 'info'}
                          color={isDone ? 'success' : lesson.isUnavailable ? 'warning' : 'secondary'}
                        />
                      }
                      endContent={
                        <HStack gap={1} vAlign="center">
                          {lesson.isPreviewFree && !canAccessAllLessons && (
                            <Badge label="Amostra Grátis" variant="info" />
                          )}
                          {onSelectLesson && canOpen && (
                            <Button
                              size="sm"
                              variant="ghost"
                              label="Abrir"
                              onClick={() => onSelectLesson(lesson.id)}
                            />
                          )}
                        </HStack>
                      }
                    />
                  );
                })}
              </List>
            </VStack>
          </Collapsible>
        ))}
      </VStack>
    </CollapsibleGroup>
  );
}
