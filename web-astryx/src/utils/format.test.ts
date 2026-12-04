import { describe, expect, it } from 'vitest'
import { fallback, formatBytes, formatDateTime } from '@/utils/format'

describe('formatDateTime', () => {
  it('空值返回占位符', () => {
    expect(formatDateTime()).toBe('—')
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('')).toBe('—')
  })

  it('格式化合法时间', () => {
    expect(formatDateTime('2026-11-13T08:30:00')).toBe('2026-11-13 08:30:00')
  })

  it('非法时间原样返回', () => {
    expect(formatDateTime('not-a-date')).toBe('not-a-date')
  })
})

describe('formatBytes', () => {
  it('按单位换算文件大小', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })

  it('空值返回占位符', () => {
    expect(formatBytes(undefined)).toBe('—')
  })
})

describe('fallback', () => {
  it('空字符串与空值返回占位符', () => {
    expect(fallback(undefined)).toBe('—')
    expect(fallback(null)).toBe('—')
    expect(fallback('')).toBe('—')
  })

  it('数字 0 正常展示', () => {
    expect(fallback(0)).toBe('0')
  })
})
