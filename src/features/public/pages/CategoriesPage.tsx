import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { services } from '@/services/service-registry';
import type { Category } from '@/types/domain.types';
import type { CategoryListItem, CourseSummary } from '@/types/dto.types';

export function CategoriesPage() {
  const { demoVersion } = useAuth();
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.courses.listCategories();
      setCategories(list.filter((c) => c.isActive));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar categorias.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories, demoVersion]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Categorias de Conhecimento"
        subtitle="Navegue pelas trilhas temáticas disponíveis na plataforma Cortex."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Categorias' }]}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={categories.length === 0}
        emptyTitle="Nenhuma categoria ativa"
        emptyDescription="Categorias podem ser criadas pelo Administrador em /admin/categorias."
        onRetry={() => void loadCategories()}
      >
        <Grid columns={{ minWidth: 260 }} gap={4}>
          {categories.map((cat) => (
            <ClickableCard key={cat.id} label={cat.name} href={`/categorias/${cat.slug}`} padding={4}>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center">
                  <Icon icon="viewColumns" size="lg" color="accent" />
                  <Badge
                    label={`${cat.publishedCoursesCount} curso(s) publicado(s)`}
                    variant="info"
                  />
                </HStack>
                <Heading level={3}>{cat.name}</Heading>
                <Text size="sm" color="secondary">
                  {cat.description}
                </Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
      </DataStateWrapper>
    </VStack>
  );
}

export function CategoryDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { demoVersion } = useAuth();
  const [category, setCategory] = useState<Category | null>(null);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!slug) return;
    setIsLoading(true);
    setError(null);
    try {
      const [cat, list] = await Promise.all([
        services.courses.getCategoryBySlug(slug),
        services.courses.listPublicCourses({ categorySlug: slug }),
      ]);
      setCategory(cat);
      setCourses(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar categoria.');
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail, demoVersion]);

  return (
    <VStack gap={5}>
      <PageHeader
        title={category?.name ?? 'Categoria'}
        subtitle={category?.description ?? 'Cursos publicados nesta área temática.'}
        breadcrumbs={[
          { label: 'Início', href: '/' },
          { label: 'Categorias', href: '/categorias' },
          { label: category?.name ?? slug ?? '' },
        ]}
        actions={<Button variant="secondary" label="Ver catálogo completo" href="/catalogo" />}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!category || courses.length === 0}
        emptyTitle={category ? 'Nenhum curso publicado nesta categoria ainda' : 'Categoria não encontrada'}
        emptyDescription="Explore outras áreas de conhecimento ou publique um curso nesta categoria."
        emptyAction={<Button variant="primary" label="Explorar categorias" href="/categorias" />}
        onRetry={() => void loadDetail()}
      >
        <Grid columns={{ minWidth: 280 }} gap={4}>
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </Grid>
      </DataStateWrapper>
    </VStack>
  );
}
