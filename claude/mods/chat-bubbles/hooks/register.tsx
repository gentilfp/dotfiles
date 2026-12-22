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

    // A long message stays off the left 30% (the engine's row refuses a Box with a width around it).
    const left = Math.floor((e.viewport?.columns ?? 80) * 0.3)

    return (
      <Box borderStyle="round" borderColor={BORDER} paddingX={1} marginTop={1} marginLeft={left} alignSelf="flex-end">
        {/* The engine's row brings a blank line above it: pull it out of the box. */}
        <Box marginTop={-1}>{row}</Box>
      </Box>
    )
  })
}
