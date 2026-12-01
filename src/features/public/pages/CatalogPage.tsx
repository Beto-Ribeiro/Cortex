import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Pagination } from '@astryxdesign/core/Pagination';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { services } from '@/services/service-registry';
import type { CourseLevel } from '@/types/domain.types';
import type { CategoryListItem, CourseSummary } from '@/types/dto.types';

const PAGE_SIZE = 6;

export function CatalogPage() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [level, setLevel] = useState<CourseLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'hours'>('recent');
  const [page, setPage] = useState(1);

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [courseList, catList] = await Promise.all([
        services.courses.listPublicCourses({
          search,
          categoryId,
          level,
          sortBy,
        }),
        services.courses.listCategories(),
      ]);
      setCourses(courseList);
      setCategories(catList.filter((c) => c.isActive));
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar cursos.');
    } finally {
      setIsLoading(false);
    }
  }, [search, categoryId, level, sortBy]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const totalPages = Math.max(1, Math.ceil(courses.length / PAGE_SIZE));
  const paginatedCourses = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return courses.slice(start, start + PAGE_SIZE);
  }, [courses, page]);

  function handleResetFilters() {
    setSearch('');
    setCategoryId('all');
    setLevel('all');
    setSortBy('recent');
    setPage(1);
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Catálogo de Cursos"
        subtitle="Explore todas as formações publicadas na plataforma Cortex e filtre por categoria, nível ou carga horária."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Catálogo' }]}
      />

      <Card padding={4}>
        <VStack gap={3}>
          <Grid columns={{ minWidth: 220 }} gap={3}>
            <TextInput
              label="Buscar cursos"
              placeholder="Título, tema, categoria ou professor..."
              startIcon="search"
              hasClear
              value={search}
              onChange={setSearch}
            />
            <Selector
              label="Categoria"
              value={categoryId}
              onChange={(val) => setCategoryId(val ?? 'all')}
              options={[
                { value: 'all', label: 'Todas as categorias' },
                ...categories.map((cat) => ({
                  value: cat.id,
                  label: `${cat.name} (${cat.publishedCoursesCount})`,
                })),
              ]}
            />
            <Selector
              label="Ordenar por"
              value={sortBy}
              onChange={(val) => setSortBy((val as 'recent' | 'title' | 'hours') ?? 'recent')}
              options={[
                { value: 'recent', label: 'Mais recentes' },
                { value: 'title', label: 'Ordem alfabética (A-Z)' },
                { value: 'hours', label: 'Maior carga horária' },
              ]}
            />
          </Grid>

          <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
            <SegmentedControl
              label="Filtrar por nível"
              value={level}
              onChange={(val) => setLevel(val as CourseLevel | 'all')}
            >
              <SegmentedControlItem value="all" label="Todos os níveis" />
              <SegmentedControlItem value="beginner" label="Iniciante" />
              <SegmentedControlItem value="intermediate" label="Intermediário" />
              <SegmentedControlItem value="advanced" label="Avançado" />
            </SegmentedControl>

            <HStack gap={2} vAlign="center">
              <Text size="sm" color="secondary">
                {courses.length} curso(s) encontrado(s)
              </Text>
              {(search || categoryId !== 'all' || level !== 'all') && (
                <Button
                  size="sm"
                  variant="ghost"
                  label="Limpar filtros"
                  onClick={handleResetFilters}
                />
              )}
            </HStack>
          </HStack>
        </VStack>
      </Card>

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={courses.length === 0}
        emptyTitle={
          search || categoryId !== 'all' || level !== 'all'
            ? 'Nenhum curso corresponde aos filtros'
            : 'Nenhum curso publicado disponível'
        }
        emptyDescription={
          search || categoryId !== 'all' || level !== 'all'
            ? 'Tente remover alguns filtros ou buscar por outro termo.'
            : 'Assim que os professores publicarem novos cursos, eles aparecerão neste catálogo.'
        }
        emptyAction={
          search || categoryId !== 'all' || level !== 'all' ? (
            <Button variant="primary" label="Limpar filtros" onClick={handleResetFilters} />
          ) : undefined
        }
        onRetry={() => void loadCatalog()}
      >
        <VStack gap={4}>
          <Grid columns={{ minWidth: 280 }} gap={4}>
            {paginatedCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </Grid>

          {totalPages > 1 && (
            <HStack hAlign="center">
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            </HStack>
          )}
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}
