import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string
  children?: ReactNode
}

/**
 * 把 Astryx 的 href 约定适配到 react-router 的 Link，
 * 供 SideNavItem / Tab / Link 等组件的 `as` 属性使用。
 */
export const RouterLink = forwardRef<HTMLAnchorElement, Props>(function RouterLink(
  { href, children, ...rest },
  ref,
) {
  return (
    <Link ref={ref} to={href} {...rest}>
      {children}
    </Link>
  )
})
