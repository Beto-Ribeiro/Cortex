import { Route, Routes } from 'react-router';
import { AdminLayout } from '@/app/layouts/AdminLayout';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { StudentLayout } from '@/app/layouts/StudentLayout';
import { TeacherLayout } from '@/app/layouts/TeacherLayout';
import {
  AdminBadgesPage,
  AdminCategoriesPage,
  AdminCoursesPage,
  AdminEnrollmentsPage,
  AdminLogsPage,
  AdminModerationPage,
  AdminSettingsPage,
} from '@/features/admin/pages/AdminCatalogAndGovernancePages';
import {
  AdminDashboardPage,
  AdminStudentsPage,
  AdminTeachersPage,
  AdminUsersPage,
} from '@/features/admin/pages/AdminDashboardAndUsersPages';
import {
  AccessDeniedPage,
  ForgotPasswordPage,
  LoginPage,
  LogoutPage,
  RegisterPage,
  ResetPasswordPage,
  SessionExpiredPage,
} from '@/features/auth/pages/AuthPages';
import { DemoHubPage } from '@/features/auth/pages/DemoHubPage';
import { LessonPlayerPage } from '@/features/learning/pages/LessonPlayerPage';
import {
  CompletedCoursesPage,
  ContinueWatchingPage,
  StudentCoursesPage,
} from '@/features/learning/pages/StudentCoursesPages';
import { StudentDashboardPage } from '@/features/learning/pages/StudentDashboardPage';
import {
  StudentBadgesPage,
  StudentMaterialsPage,
  StudentProfilePage,
  StudentProgressPage,
  StudentSettingsPage,
} from '@/features/learning/pages/StudentMaterialsAndProgressPages';
import { CatalogPage } from '@/features/public/pages/CatalogPage';
import { CategoriesPage, CategoryDetailPage } from '@/features/public/pages/CategoriesPage';
import { CourseDetailPage } from '@/features/public/pages/CourseDetailPage';
import { HomePage } from '@/features/public/pages/HomePage';
import {
  AboutPage,
  ContactPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from '@/features/public/pages/InstitutionalPages';
import { TeacherPublicProfilePage } from '@/features/public/pages/TeacherPublicProfilePage';
import {
  TeacherCourseFormPage,
  TeacherCoursePreviewPage,
  TeacherCourseStructurePage,
  TeacherLessonEditorPage,
} from '@/features/teacher/pages/TeacherAuthoringPages';
import {
  TeacherCoursesPage,
  TeacherDashboardPage,
  TeacherMetricsPage,
  TeacherStudentsPage,
} from '@/features/teacher/pages/TeacherDashboardAndCoursesPages';

export function AppRoutes() {
  return (
    <Routes>
      {/* Paginas Publicas */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalogo" element={<CatalogPage />} />
        <Route path="/categorias" element={<CategoriesPage />} />
        <Route path="/categorias/:slug" element={<CategoryDetailPage />} />
        <Route path="/cursos/:slug" element={<CourseDetailPage />} />
        <Route path="/professores/:id" element={<TeacherPublicProfilePage />} />
        <Route path="/sobre" element={<AboutPage />} />
        <Route path="/contato" element={<ContactPage />} />
        <Route path="/termos" element={<TermsPage />} />
        <Route path="/privacidade" element={<PrivacyPage />} />
        <Route path="/demo" element={<DemoHubPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Autenticacao Simulada */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/logout" element={<LogoutPage />} />
        <Route path="/acesso-negado" element={<AccessDeniedPage />} />
        <Route path="/sessao-expirada" element={<SessionExpiredPage />} />
      </Route>

      {/* Area do Aluno */}
      <Route path="/aluno" element={<StudentLayout />}>
        <Route index element={<StudentDashboardPage />} />
        <Route path="cursos" element={<StudentCoursesPage />} />
        <Route path="continuar" element={<ContinueWatchingPage />} />
        <Route path="cursos/:courseId/aulas/:lessonId" element={<LessonPlayerPage />} />
        <Route path="materiais" element={<StudentMaterialsPage />} />
        <Route path="progresso" element={<StudentProgressPage />} />
        <Route path="concluidos" element={<CompletedCoursesPage />} />
        <Route path="badges" element={<StudentBadgesPage />} />
        <Route path="perfil" element={<StudentProfilePage />} />
        <Route path="configuracoes" element={<StudentSettingsPage />} />
      </Route>

      {/* Area do Professor */}
      <Route path="/professor" element={<TeacherLayout />}>
        <Route index element={<TeacherDashboardPage />} />
        <Route path="cursos" element={<TeacherCoursesPage />} />
        <Route path="cursos/novo" element={<TeacherCourseFormPage />} />
        <Route path="cursos/:courseId/editar" element={<TeacherCourseFormPage />} />
        <Route path="cursos/:courseId/estrutura" element={<TeacherCourseStructurePage />} />
        <Route
          path="cursos/:courseId/aulas/:lessonId/editar"
          element={<TeacherLessonEditorPage />}
        />
        <Route path="cursos/:courseId/preview" element={<TeacherCoursePreviewPage />} />
        <Route path="alunos" element={<TeacherStudentsPage />} />
        <Route path="indicadores" element={<TeacherMetricsPage />} />
      </Route>

      {/* Area Administrativa */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="usuarios" element={<AdminUsersPage />} />
        <Route path="professores" element={<AdminTeachersPage />} />
        <Route path="alunos" element={<AdminStudentsPage />} />
        <Route path="cursos" element={<AdminCoursesPage />} />
        <Route path="categorias" element={<AdminCategoriesPage />} />
        <Route path="badges" element={<AdminBadgesPage />} />
        <Route path="moderacao" element={<AdminModerationPage />} />
        <Route path="matriculas" element={<AdminEnrollmentsPage />} />
        <Route path="logs" element={<AdminLogsPage />} />
        <Route path="configuracoes" element={<AdminSettingsPage />} />
      </Route>
    </Routes>
  );
}
