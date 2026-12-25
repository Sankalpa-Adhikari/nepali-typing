import * as stylex from '@stylexjs/stylex'
import { colors, font, radius, space } from '../tokens.stylex'

/** Shared by <Button> and links that look like buttons. */
export const buttonStyles = stylex.create({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    minHeight: 38,
    paddingInline: space[4],
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: radius.md,
    fontSize: font.sm,
    fontWeight: 600,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
  },
  primary: {
    backgroundColor: {
      default: colors.accent,
      ':hover': `color-mix(in oklab, ${colors.accent} 88%, ${colors.foreground})`,
    },
    color: colors.accentForeground,
    outlineColor: colors.accent,
  },
  quiet: {
    backgroundColor: { default: colors.surface, ':hover': colors.border },
    color: colors.foreground,
  },
  /** Only an icon, so it needs an aria-label and a title. */
  icon: {
    width: 38,
    paddingInline: 0,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: { default: colors.muted, ':hover': colors.foreground, ':focus-visible': colors.foreground },
    outlineColor: colors.accent,
  },
  danger: {
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: colors.error,
    boxShadow: `inset 0 0 0 1px ${colors.error}`,
  },
})
