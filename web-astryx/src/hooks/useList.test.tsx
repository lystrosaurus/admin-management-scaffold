import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useList, usePagedList } from '@/hooks/useList'

describe('useList', () => {
  it('加载成功并暴露数据', async () => {
    const loader = vi.fn().mockResolvedValue([{ id: 1 }])
    const { result } = renderHook(() => useList(loader))

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.rows).toEqual([{ id: 1 }])
    expect(result.current.error).toBeNull()
  })

  it('加载失败时暴露错误信息', async () => {
    const loader = vi.fn().mockRejectedValue(new Error('加载失败'))
    const { result } = renderHook(() => useList(loader))

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBe('加载失败')
  })

  it('refresh 会重新请求', async () => {
    const loader = vi.fn().mockResolvedValue([])
    const { result } = renderHook(() => useList(loader))

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    const callsBefore = loader.mock.calls.length
    act(() => result.current.refresh())
    await waitFor(() => expect(loader.mock.calls.length).toBe(callsBefore + 1))
  })
})

describe('usePagedList', () => {
  it('透出分页数据，切换分页重新请求', async () => {
    const loader = vi
      .fn()
      .mockImplementation((page: number) =>
        Promise.resolve({ items: [{ id: page }], total: 30, page, size: 10 }),
      )
    const { result } = renderHook(() => usePagedList(loader))

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.total).toBe(30)
    expect(result.current.rows).toEqual([{ id: 1 }])

    act(() => result.current.setPage(2))
    await waitFor(() => expect(loader).toHaveBeenCalledWith(2, 10))
    await waitFor(() => expect(result.current.rows).toEqual([{ id: 2 }]))
  })
})
