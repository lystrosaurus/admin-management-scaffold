import { Badge } from '@astryxdesign/core'

interface StatusBadgeProps {
  status?: string | null
}

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: '启用',
  INACTIVE: '停用',
  READY: '可用',
  DELETED: '已删除',
  PENDING: '待处理',
  CONFIRMED: '已确认',
  REJECTED: '已拒绝',
  LINKED: '已绑定',
  UNLINKED: '未绑定',
}

const SUCCESS_STATUS = new Set(['ACTIVE', 'READY', 'CONFIRMED', 'LINKED'])
const WARNING_STATUS = new Set(['PENDING'])
const ERROR_STATUS = new Set(['DELETED', 'REJECTED'])

export function StatusBadge({ status }: StatusBadgeProps) {
  if (!status) return <Badge variant="neutral" label="未知" />
  const label = STATUS_LABEL[status] ?? status
  if (SUCCESS_STATUS.has(status)) return <Badge variant="green" label={label} />
  if (WARNING_STATUS.has(status)) return <Badge variant="orange" label={label} />
  if (ERROR_STATUS.has(status)) return <Badge variant="red" label={label} />
  return <Badge variant="neutral" label={label} />
}
