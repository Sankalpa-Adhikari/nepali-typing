import * as stylex from '@stylexjs/stylex'
import { colors, font, radius } from '../tokens.stylex'

/** A button in the config bar that can be on. */
export const toggleStyles = stylex.create({
  base: {
    paddingInline: 10,
    paddingBlock: 5,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: 'transparent',
    fontSize: font.sm,
    lineHeight: 1.5,
    color: { default: colors.muted, ':hover': colors.foreground },
    whiteSpace: 'nowrap',
    cursor: 'pointer',
  },
  on: {
    color: { default: colors.accent, ':hover': colors.accent },
    fontWeight: 600,
  },
})
