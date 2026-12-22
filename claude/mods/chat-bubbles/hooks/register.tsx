import type { Register } from 'claude-code'

const BORDER = '#5d7b81'

export const register: Register = on => {
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const row = await next(e)

    // Only what the person typed: task notifications and other agents' messages keep their look.
    if (e.surface !== 'terminal' || e.props.task || e.props.from) {
      return row
    }

    const { Box } = $.ui.resolve(e)

    return (
      <Box borderStyle="round" borderColor={BORDER} paddingX={1} marginTop={1} alignSelf="flex-start">
        {/* The engine's row brings a blank line above it: pull it out of the box. */}
        <Box marginTop={-1}>{row}</Box>
      </Box>
    )
  })
}
