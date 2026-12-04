import type { ReactNode } from 'react'
import { Heading, HStack, Text, VStack } from '@astryxdesign/core'

interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <HStack
      justify="between"
      align="start"
      gap={4}
      wrap="wrap"
      style={{
        paddingBottom: 16,
        borderBottom: '1px solid var(--color-border-subtle)',
      }}
    >
      <VStack gap={1}>
        <Heading level={1}>{title}</Heading>
        {description ? (
          <Text type="supporting" color="secondary">
            {description}
          </Text>
        ) : null}
      </VStack>
      {actions ? <HStack gap={2}>{actions}</HStack> : null}
    </HStack>
  )
}
