import { useCallback, useEffect, useRef, useState } from 'react'
import type { PageResult } from '@/types/api'

/**
 * 不分页列表加载。
 * deps 变化时重新请求，refresh 可手动触发。
 */
export function useList<T>(load: () => Promise<T[]>, deps: unknown[] = []) {
  const loadRef = useRef(load)
  loadRef.current = load
  const [rows, setRows] = useState<T[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)
    loadRef
      .current()
      .then((data) => {
        if (active) setRows(data)
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [version, ...deps])

  const refresh = useCallback(() => setVersion((value) => value + 1), [])
  return { rows, isLoading, error, refresh }
}

type PagedLoader<T> = (page: number, size: number) => Promise<PageResult<T>>

/**
 * 分页列表加载。deps 变化时回到第一页并重新请求。
 */
export function usePagedList<T>(load: PagedLoader<T>, deps: unknown[] = [], size = 10) {
  const loadRef = useRef(load)
  loadRef.current = load
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    setPage(1)
  }, deps)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)
    loadRef
      .current(page, size)
      .then((result) => {
        if (!active) return
        setRows(result.items)
        setTotal(result.total)
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, size, version, ...deps])

  const refresh = useCallback(() => setVersion((value) => value + 1), [])
  return { rows, total, page, setPage, size, isLoading, error, refresh }
}
