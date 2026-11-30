import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { services } from '@/services/service-registry';
import type { PublicTeacherProfile } from '@/types/dto.types';

export function TeacherPublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { demoVersion } = useAuth();
  const [profile, setProfile] = useState<PublicTeacherProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTeacher = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await services.users.getPublicTeacherProfile(id);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar perfil docente.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTeacher();
  }, [loadTeacher, demoVersion]);

  return (
    <VStack gap={5}>
      <PageHeader
        title={profile?.teacher.name ?? 'Perfil do Professor'}
        subtitle={profile?.teacher.title}
        breadcrumbs={[
          { label: 'Início', href: '/' },
          { label: 'Catálogo', href: '/catalogo' },
          { label: profile?.teacher.name ?? 'Professor' },
        ]}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!profile}
        emptyTitle="Professor não encontrado"
        emptyDescription="O perfil docente solicitado não existe na base de demonstração."
        emptyAction={<Button variant="primary" label="Voltar ao Catálogo" href="/catalogo" />}
        onRetry={() => void loadTeacher()}
      >
        {profile && (
          <VStack gap={5}>
            <Card padding={5}>
              <HStack gap={4} vAlign="center" wrap="wrap">
                <Avatar name={profile.teacher.name} size="xl" />
                <VStack gap={2} maxWidth={700}>
                  <HStack gap={2} wrap="wrap">
                    <Badge label="Professor Cortex (Demo)" variant="purple" />
                    {profile.teacher.specialty && (
                      <Badge label={profile.teacher.specialty} variant="info" />
                    )}
                  </HStack>
                  <Heading level={2}>{profile.teacher.name}</Heading>
                  {profile.teacher.bio && <Text color="secondary">{profile.teacher.bio}</Text>}
                  <HStack gap={4} wrap="wrap">
                    <Text size="sm" weight="medium">
                      {profile.totalPublishedCourses} curso(s) publicado(s)
                    </Text>
                    <Text size="sm" weight="medium">
                      {profile.totalStudents} aluno(s) impactado(s)
                    </Text>
                  </HStack>
                </VStack>
              </HStack>
            </Card>

            <VStack gap={3}>
              <Heading level={2}>Cursos ministrados por este professor</Heading>
              {profile.publishedCourses.length === 0 ? (
                <Text color="secondary">Nenhum curso publicado no momento.</Text>
              ) : (
                <Grid columns={{ minWidth: 280 }} gap={4}>
                  {profile.publishedCourses.map((course) => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </Grid>
              )}
            </VStack>
          </VStack>
        )}
      </DataStateWrapper>
    </VStack>
  );
}
