import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ClassResults from '@/components/teacher/ClassResults'

const students = [
  { id: 's1', number: 1, alias: 'Ani', username: 'Peneliti-1111' },
  { id: 's2', number: 2, alias: 'Budi', username: 'Peneliti-2222' },
]
const missions = [
  { regionId: 'west-java', level: 1, title: 'Sungai' },
  { regionId: 'west-java', level: 2, title: 'Hutan' },
]
const results = [{
  studentId: 's1', regionId: 'west-java', level: 1, completed: true, attempts: 2,
  firstScore: 2, bestScore: 3, total: 3, quizTries: 2, reflection: 'Tanam pohon.',
  lastActivity: '2026-12-24T03:00:00Z',
}]

const view = () =>
  render(<ClassResults className="7A" students={students} missions={missions} results={results} />)

describe('ClassResults', () => {
  it('shows each student for the chosen mission', async () => {
    const user = userEvent.setup()
    view()

    const [ani, budi] = screen.getAllByTestId('student-result')
    expect(ani).toHaveTextContent('✓ Selesai')
    expect(ani).toHaveTextContent('pertama 2/3, terbaik 3/3 (2x)')
    expect(ani).toHaveTextContent('Tanam pohon.')
    expect(budi).toHaveTextContent('Belum main')
    expect(screen.getByTestId('mission-summary')).toHaveTextContent('1 dari 2 siswa')

    await user.click(screen.getByRole('button', { name: 'Hutan' }))
    expect(screen.getByTestId('mission-summary')).toHaveTextContent('0 dari 2 siswa')
    expect(screen.queryByText('Tanam pohon.')).not.toBeInTheDocument()
  })

  it('downloads a file named after the class', async () => {
    const createUrl = vi.fn(() => 'blob:x')
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('hasil-7A.csv')
    })
    const user = userEvent.setup()
    view()

    await user.click(screen.getByRole('button', { name: 'Unduh CSV (semua misi)' }))

    expect(click).toHaveBeenCalled()
    expect(createUrl).toHaveBeenCalled()
    click.mockRestore()
  })
})
