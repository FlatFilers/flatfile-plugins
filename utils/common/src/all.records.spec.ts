import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecords, getRecordsRaw, updateRecords } from './all.records'

vi.mock('@flatfile/cross-env-config', () => ({
  CrossEnvConfig: {
    get: vi.fn((key: string) => {
      if (key === 'FLATFILE_BEARER_TOKEN') return 'test-token'
      return undefined
    }),
  },
}))

const mockFetch = vi.fn()

const okResponse = (body: unknown) => ({
  ok: true,
  status: 200,
  json: async () => body,
  text: async () => JSON.stringify(body),
})

describe('all.records', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    vi.stubGlobal('fetch', mockFetch)
  })

  describe('getRecordsRaw', () => {
    it('should call fetch with the sheet records url and auth headers', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ data: { records: [{ id: 'rec1' }] } })
      )

      const records = await getRecordsRaw('sheet_123')

      expect(records).toEqual([{ id: 'rec1' }])
      expect(mockFetch).toHaveBeenCalledWith(
        'https://platform.flatfile.com/api/v1/sheets/sheet_123/records?pageNumber=1&pageSize=5000',
        {
          method: 'GET',
          headers: {
            Authorization: 'Bearer test-token',
            'Content-Type': 'application/json',
          },
        }
      )
    })

    it('should throw when the response is not ok', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 500 })

      await expect(getRecordsRaw('sheet_123')).rejects.toThrow(
        'Reading 1 of sheet_123 failed.'
      )
    })

    it('should return an empty array when the response body is not valid json', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('invalid json')
        },
      })

      const records = await getRecordsRaw('sheet_123')
      expect(records).toEqual([])
    })
  })

  describe('createRecords', () => {
    it('should post records with force hooks header', async () => {
      mockFetch.mockResolvedValue(okResponse({ data: { commitId: 'c1' } }))

      const commitId = await createRecords('sheet_123', [
        { name: { value: 'John Doe' } },
      ])

      expect(commitId).toBe('c1')
      const [url, init] = mockFetch.mock.calls[0]
      expect(url).toBe(
        'https://platform.flatfile.com/api/v1/sheets/sheet_123/records'
      )
      expect(init.method).toBe('POST')
      expect(init.headers['x-force-hooks']).toBe('true')
      expect(init.body).toBe(
        JSON.stringify([{ name: { value: 'John Doe' } }])
      )
    })

    it('should throw when the response is not ok', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => 'bad request',
      })

      await expect(
        createRecords('sheet_123', [{ name: { value: 'John Doe' } }])
      ).rejects.toThrow('Creating records failed.')
    })
  })

  describe('updateRecords', () => {
    it('should put records with force hooks header', async () => {
      mockFetch.mockResolvedValue(okResponse({ data: { commitId: 'c2' } }))

      const commitId = await updateRecords('sheet_123', [
        { name: { value: 'Jane Doe' } },
      ])

      expect(commitId).toBe('c2')
      const [url, init] = mockFetch.mock.calls[0]
      expect(url).toBe(
        'https://platform.flatfile.com/api/v1/sheets/sheet_123/records'
      )
      expect(init.method).toBe('PUT')
      expect(init.headers['x-force-hooks']).toBe('true')
    })

    it('should return not-modified on a 304 response', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 304 })

      const commitId = await updateRecords('sheet_123', [])
      expect(commitId).toBe('not-modified')
    })

    it('should throw when the response is not ok', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'server error',
      })

      await expect(
        updateRecords('sheet_123', [])
      ).rejects.toThrow('Updating records failed.')
    })
  })
})
