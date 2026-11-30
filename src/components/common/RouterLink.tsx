import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Link as ReactRouterLink } from 'react-router';

type AnchorProps = ComponentPropsWithoutRef<'a'> & {
  href?: string;
};

/**
 * Adaptador entre Astryx LinkProvider (que passa `href`) e React Router (`to`).
 */
export const RouterLink = forwardRef<HTMLAnchorElement, AnchorProps>(
  function RouterLink({ href, children, ...rest }, ref) {
    if (!href || href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) {
      return (
        <a ref={ref} href={href} {...rest}>
          {children}
        </a>
      );
    }

    return (
      <ReactRouterLink ref={ref} to={href} {...rest}>
        {children}
      </ReactRouterLink>
    );
  },
);
