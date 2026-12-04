import type { FormEvent, ReactNode } from 'react'
import { Banner, Button, Dialog, DialogHeader, HStack, VStack } from '@astryxdesign/core'

interface FormDialogProps {
  isOpen: boolean
  title: string
  onOpenChange: (isOpen: boolean) => void
  onSubmit: () => void
  isSubmitting?: boolean
  error?: string | null
  submitLabel?: string
  children: ReactNode
}

export function FormDialog({
  isOpen,
  title,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
  error = null,
  submitLabel = '保存',
  children,
}: FormDialogProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={560}>
      <DialogHeader title={title} onOpenChange={onOpenChange} />
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <VStack gap={4} style={{ overflowY: 'auto', maxHeight: '55dvh', paddingRight: 4 }}>
          {error ? <Banner status="error" title={error} /> : null}
          {children}
        </VStack>
        <HStack justify="end" gap={2} style={{ paddingTop: 16 }}>
          <Button
            type="button"
            label="取消"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            isDisabled={isSubmitting}
          />
          <Button type="submit" label={submitLabel} variant="primary" isLoading={isSubmitting} />
        </HStack>
      </form>
    </Dialog>
  )
}
