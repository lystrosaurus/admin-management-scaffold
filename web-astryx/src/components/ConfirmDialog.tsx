import { Button, Dialog, DialogHeader, HStack, Text, VStack } from '@astryxdesign/core'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  description: string
  confirmLabel?: string
  isSubmitting?: boolean
  onConfirm: () => void
  onOpenChange: (isOpen: boolean) => void
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = '确认删除',
  isSubmitting = false,
  onConfirm,
  onOpenChange,
}: ConfirmDialogProps) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="required" width={420}>
      <DialogHeader title={title} onOpenChange={onOpenChange} />
      <VStack gap={4}>
        <Text>{description}</Text>
        <HStack justify="end" gap={2}>
          <Button label="取消" variant="secondary" onClick={() => onOpenChange(false)} />
          <Button
            label={confirmLabel}
            variant="destructive"
            isLoading={isSubmitting}
            onClick={onConfirm}
          />
        </HStack>
      </VStack>
    </Dialog>
  )
}
