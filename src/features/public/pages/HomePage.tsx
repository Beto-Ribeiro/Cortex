import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CortexLogo } from '@/components/common/CortexLogo';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { StatMetricCard } from '@/components/common/StatMetricCard';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { services } from '@/services/service-registry';
import type { CategoryListItem, CourseSummary } from '@/types/dto.types';

export function HomePage() {
  const { currentUser, platformSettings } = useAuth();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [courseList, catList] = await Promise.all([
        services.courses.listPublicCourses(),
        services.courses.listCategories(),
      ]);
      setCourses(courseList);
      setCategories(catList.filter((c) => c.isActive));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar vitrine pública.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalLessons = courses.reduce((sum, c) => sum + c.lessonsCount, 0);
  const totalHours = courses.reduce((sum, c) => sum + c.estimatedHours, 0);
  const allowRegistration = platformSettings?.allowSelfRegistration ?? true;

  return (
    <VStack gap={6}>
      {/* Hero section */}
      <Section variant="muted" padding={6}>
        <VStack gap={4} maxWidth={760}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Badge label="Plataforma Educacional" variant="info" />
            <Badge label="Trilhas & Certificações" variant="purple" />
          </HStack>
          <CortexLogo size="hero" />
          <Heading level={1}>
            Sabedoria técnica estruturada em trilhas, módulos práticos e conquistas verificáveis.
          </Heading>
          <Text size="lg" color="secondary">
            Aprenda engenharia de software, arquitetura, design systems e inteligência artificial
            com progresso contínuo, materiais de apoio e acompanhamento por aula.
          </Text>
          <HStack gap={2} wrap="wrap">
            <Button variant="primary" size="lg" label="Explorar Catálogo" href="/catalogo" />
            {!currentUser && allowRegistration && (
              <Button variant="secondary" size="lg" label="Criar Conta Gratuita" href="/cadastro" />
            )}
            <Button variant="ghost" size="lg" label="Conhecer a Plataforma" href="/sobre" />
          </HStack>
        </VStack>
      </Section>

      {/* Indicadores reais do catalogo */}
      <Grid columns={{ minWidth: 200 }} gap={4}>
        <StatMetricCard
          label="Cursos Publicados"
          value={courses.length}
          helperText="Aulas em vídeo, texto, arquivos e conteúdo misto"
          badgeLabel="Catálogo"
          badgeVariant="info"
        />
        <StatMetricCard
          label="Áreas do Conhecimento"
          value={categories.length}
          helperText="Trilhas organizadas por domínio"
          badgeLabel="Categorias"
          badgeVariant="neutral"
        />
        <StatMetricCard
          label="Aulas Disponíveis"
          value={totalLessons}
          helperText="Currículo estruturado em módulos"
          badgeLabel="Conteúdo"
          badgeVariant="success"
        />
        <StatMetricCard
          label="Carga Horária"
          value={`${totalHours}h`}
          helperText="Horas estimadas no catálogo ativo"
          badgeLabel="Formação"
          badgeVariant="warning"
        />
      </Grid>

      {/* Cursos em destaque */}
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <VStack gap={1}>
            <Heading level={2}>Cursos em Destaque</Heading>
            <Text color="secondary" size="sm">
              Trilhas publicadas pelos professores especialistas da plataforma.
            </Text>
          </VStack>
          <Button variant="secondary" label="Ver catálogo completo" href="/catalogo" />
        </HStack>

        <DataStateWrapper
          isLoading={isLoading}
          error={error}
          isEmpty={courses.length === 0}
          emptyTitle="Nenhum curso publicado no momento"
          emptyDescription="Novos cursos publicados pelos professores aparecerão automaticamente aqui."
          onRetry={() => void loadData()}
        >
          <Grid columns={{ minWidth: 280 }} gap={4}>
            {courses.slice(0, 6).map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </Grid>
        </DataStateWrapper>
      </VStack>

      {/* Categorias */}
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Heading level={2}>Explorar por Categoria</Heading>
          <Button variant="ghost" label="Todas as categorias" href="/categorias" />
        </HStack>

        <Grid columns={{ minWidth: 240 }} gap={3}>
          {categories.map((cat) => (
            <ClickableCard
              key={cat.id}
              label={cat.name}
              href={`/categorias/${cat.slug}`}
              padding={4}
            >
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center">
                  <Icon icon="viewColumns" color="accent" />
                  <Badge label={`${cat.publishedCoursesCount} curso(s)`} variant="neutral" />
                </HStack>
                <Heading level={3}>{cat.name}</Heading>
                <Text size="sm" color="secondary" maxLines={2}>
                  {cat.description}
                </Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
      </VStack>

      {/* Pilares da plataforma */}
      <VStack gap={3}>
        <Heading level={2}>Como Funciona o Cortex</Heading>
        <Grid columns={{ minWidth: 260 }} gap={4}>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Para Alunos" variant="info" />
              <Heading level={3}>Estudo Contínuo e Gamificado</Heading>
              <Text size="sm" color="secondary">
                Retome exatamente da última aula assistida, baixe materiais complementares e
                desbloqueie badges conforme avança nas trilhas.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Para Professores" variant="purple" />
              <Heading level={3}>Estúdio Completo de Autoria</Heading>
              <Text size="sm" color="secondary">
                Estruture cursos em módulos, publique aulas em vídeo ou Markdown, envie arquivos
                complementares e acompanhe o progresso da turma.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Governança" variant="warning" />
              <Heading level={3}>Qualidade Curricular</Heading>
              <Text size="sm" color="secondary">
                Curadoria editorial, gestão de categorias, critérios de conquistas e auditoria
                integrada em toda a jornada acadêmica.
              </Text>
            </VStack>
          </Card>
        </Grid>
      </VStack>
    </VStack>
  );
}
