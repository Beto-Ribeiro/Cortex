import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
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
  const { demoVersion } = useAuth();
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
  }, [loadData, demoVersion]);

  return (
    <VStack gap={6}>
      {/* Hero section */}
      <Section variant="muted" padding={6}>
        <VStack gap={4} maxWidth={760}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Badge label="Etapa 1 • Frontend em Demonstração" variant="info" />
            <Badge label="Astryx Gothic" variant="purple" />
          </HStack>
          <CortexLogo size="hero" />
          <Heading level={1}>
            Sabedoria técnica estruturada em trilhas, módulos e conquistas reais de UX.
          </Heading>
          <Text size="lg" color="secondary">
            Explore o catálogo público, teste a experiência completa como Aluno, Professor ou
            Administrador usando dados simulados e valide todos os fluxos antes da Etapa 2.
          </Text>
          <HStack gap={2} wrap="wrap">
            <Button variant="primary" size="lg" label="Explorar Catálogo" href="/catalogo" />
            <Button variant="secondary" size="lg" label="Testar Perfis no Modo Demo" href="/demo" />
            <Button variant="ghost" size="lg" label="Sobre o Projeto" href="/sobre" />
          </HStack>
        </VStack>
      </Section>

      {/* Destaques numericos simulados */}
      <Grid columns={{ minWidth: 200 }} gap={4}>
        <StatMetricCard
          label="Cursos Publicados (Demo)"
          value={courses.length}
          helperText="Com aulas em vídeo, texto, arquivo e misto"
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
          label="Perfis Simuláveis"
          value={3}
          helperText="Aluno, Professor e Administrador"
          badgeLabel="1-Click"
          badgeVariant="success"
        />
        <StatMetricCard
          label="Contratos Desacoplados"
          value={7}
          helperText="Prontos para Supabase na Etapa 2"
          badgeLabel="Arquitetura"
          badgeVariant="warning"
        />
      </Grid>

      <Banner
        status="info"
        title="Quer validar tudo em 30 segundos?"
        description="Acesse a Central de Demonstração ou use os atalhos na barra superior para entrar como aluno@demo.local, professor@demo.local ou admin@demo.local."
        endContent={<Button size="sm" variant="primary" label="Abrir Central Demo" href="/demo" />}
      />

      {/* Cursos em destaque */}
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <VStack gap={1}>
            <Heading level={2}>Cursos em Destaque</Heading>
            <Text color="secondary" size="sm">
              Conteúdo demonstrativo publicado pelos docentes fictícios da plataforma.
            </Text>
          </VStack>
          <Button variant="secondary" label="Ver catálogo completo" href="/catalogo" />
        </HStack>

        <DataStateWrapper
          isLoading={isLoading}
          error={error}
          isEmpty={courses.length === 0}
          emptyTitle="Nenhum curso publicado no momento"
          emptyDescription="Publique um curso pelo perfil de Professor para vê-lo aqui."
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
            <ClickableCard key={cat.id} label={cat.name} href={`/categorias/${cat.slug}`} padding={4}>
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

      {/* Depoimentos simulados */}
      <VStack gap={3}>
        <Heading level={2}>Experiência Validada por Perfis (Simulado)</Heading>
        <Grid columns={{ minWidth: 260 }} gap={4}>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Jornada do Aluno" variant="info" />
              <Text size="sm">
                “Consigo retomar exatamente a aula onde parei, acompanhar o progresso por módulo e
                desbloquear badges assim que concluo 100% da trilha.”
              </Text>
              <Text size="xsm" color="secondary">
                — Lucas Ferreira (aluno@demo.local)
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Jornada do Professor" variant="purple" />
              <Text size="sm">
                “Organizar módulos, reordenar aulas, simular upload de materiais e visualizar o preview
                como aluno torna a autoria rápida e segura.”
              </Text>
              <Text size="xsm" color="secondary">
                — Prof. Rafael Mendes (professor@demo.local)
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge label="Jornada do Admin" variant="warning" />
              <Text size="sm">
                “Moderação de cursos, criação de categorias, regras de badges e trilha de logs
                simulados em um painel unificado.”
              </Text>
              <Text size="xsm" color="secondary">
                — Helena Costa (admin@demo.local)
              </Text>
            </VStack>
          </Card>
        </Grid>
      </VStack>
    </VStack>
  );
}
