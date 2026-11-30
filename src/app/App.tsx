import { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router';
import { LinkProvider } from '@astryxdesign/core/Link';
import { Theme } from '@astryxdesign/core/theme';
import { defaultThemeSlug, themeModes, themes } from '../astryx-themes';
import { RouterLink } from '@/components/common/RouterLink';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { AppRoutes } from './router';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={themeModes[defaultThemeSlug] ?? 'dark'}>
      <LinkProvider component={RouterLink}>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LinkProvider>
    </Theme>
  );
}
