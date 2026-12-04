import type { ReactNode } from 'react'
import { Card, EmptyState, HStack, Pagination, Spinner, Table, Text, VStack } from '@astryxdesign/core'
import { pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  isLoading?: boolean
  error?: string | null
  emptyText?: string
  page?: number
  pageSize?: number
  total?: number
  onPageChange?: (page: number) => void
  footer?: ReactNode
  toolbar?: ReactNode
}

type TableRowRecord = Record<string, unknown>

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading = false,
  error = null,
  emptyText = '暂无数据',
  page,
  pageSize,
  total,
  onPageChange,
  footer,
  toolbar,
}: DataTableProps<T>) {
  const tableColumns: TableColumn<TableRowRecord>[] = columns.map((column) => ({
    key: column.key,
    header: column.header,
    width:
      column.key === 'actions'
        ? pixel(148)
        : proportional(1, { minWidth: 88 }),
    renderCell: (row) => column.render(row as unknown as T),
  }))

  return (
    <VStack gap={3}>
      {toolbar}
      <Card padding={0}>
        <div className="astryx-page-scroll">
          <Table
            data={rows as unknown as TableRowRecord[]}
            columns={tableColumns}
            idKey={(row) => rowKey(row as unknown as T)}
            emptyState={<EmptyState title={emptyText} isCompact />}
            hasHover
          />
        </div>
        {isLoading ? (
          <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}>
            <Spinner label="加载中" />
          </div>
        ) : null}
        {!isLoading && error ? (
          <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}>
            <Text color="secondary">{error}</Text>
          </div>
        ) : null}
      </Card>
      <HStack justify="between" align="center" wrap="wrap" gap={3}>
        <HStack gap={2} align="center">
          {footer}
        </HStack>
        {onPageChange && page !== undefined && total !== undefined ? (
          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={total}
            variant="count"
            onChange={onPageChange}
          />
        ) : null}
      </HStack>
    </VStack>
  )
}
