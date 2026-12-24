import type { Language } from '@/lib/i18n'

/**
 * Learning content per mission. DRAFT: it has not been reviewed by a teacher.
 * When you change which option is correct, update lesson_catalog in a new
 * migration; src/test/lessons.test.ts checks that they agree.
 */
export type Text = Record<Language, string>

export type Question = {
  prompt: Text
  options: [Text, Text, Text]
  answer: 0 | 1 | 2
  explanation: Text
}

export type Lesson = {
  regionId: string
  level: number
  objective: Text
  questions: Question[]
  reflection: Text
}

export const LESSONS: Lesson[] = [
  {
    regionId: 'west-java',
    level: 1,
    objective: {
      id: 'Menjelaskan bagaimana sampah, limbah rumah, pohon di tepi sungai, dan kebiasaan warga memengaruhi sungai.',
      en: 'Explain how rubbish, household wastewater, riverbank trees, and daily habits affect a river.',
    },
    questions: [
      {
        prompt: {
          id: 'Mengapa sampah makanan dan daun yang menumpuk di sungai bisa membuat ikan mati?',
          en: 'Why can food waste and leaves piling up in a river kill fish?',
        },
        options: [
          { id: 'Ikan menjadi terlalu kenyang.', en: 'The fish get too full.' },
          {
            id: 'Pembusukannya menghabiskan oksigen di dalam air.',
            en: 'Their decay uses up the oxygen in the water.',
          },
          { id: 'Air menjadi terlalu dingin.', en: 'The water becomes too cold.' },
        ],
        answer: 1,
        explanation: {
          id: 'Pengurai yang membusukkan sampah memakai oksigen. Kalau sampahnya banyak, oksigen untuk ikan tidak cukup.',
          en: 'Decomposers use oxygen while breaking waste down. With a lot of waste, too little is left for fish.',
        },
      },
      {
        prompt: {
          id: 'Apa manfaat utama pohon di tepi sungai?',
          en: 'What is the main benefit of trees along a riverbank?',
        },
        options: [
          { id: 'Membuat air mengalir lebih cepat.', en: 'They make the water flow faster.' },
          { id: 'Menghilangkan semua sampah plastik.', en: 'They remove all plastic waste.' },
          {
            id: 'Akarnya menahan tanah dan daunnya meneduhkan air.',
            en: 'Their roots hold the soil and their leaves shade the water.',
          },
        ],
        answer: 2,
        explanation: {
          id: 'Akar mengurangi longsor tanah ke sungai, dan air yang teduh lebih sejuk sehingga menyimpan lebih banyak oksigen.',
          en: 'Roots reduce soil washing into the river, and shaded water stays cooler, so it holds more oxygen.',
        },
      },
      {
        prompt: {
          id: 'Sungai sudah dibersihkan. Apa yang paling membantu agar tidak tercemar lagi?',
          en: 'The river has been cleaned. What helps most to stop it getting polluted again?',
        },
        options: [
          {
            id: 'Mencegah sampah dan limbah masuk dari sumbernya.',
            en: 'Stopping waste and wastewater at their source.',
          },
          { id: 'Membersihkan sungai setahun sekali.', en: 'Cleaning the river once a year.' },
          { id: 'Menebar lebih banyak ikan.', en: 'Releasing more fish.' },
        ],
        answer: 0,
        explanation: {
          id: 'Membersihkan hanya mengatasi sampah yang sudah ada. Selama sumbernya tidak dihentikan, sungai akan kotor lagi.',
          en: 'Cleaning only deals with waste already there. Unless the source stops, the river gets dirty again.',
        },
      },
    ],
    reflection: {
      id: 'Apa satu hal yang bisa kamu lakukan di rumah atau sekolah agar sungai di sekitarmu lebih bersih? Mengapa itu membantu?',
      en: 'What is one thing you can do at home or school to keep nearby rivers cleaner? Why would it help?',
    },
  },
  {
    regionId: 'west-java',
    level: 2,
    objective: {
      id: 'Menjelaskan mengapa keanekaragaman hayati hutan penting dan bagaimana hutan dipulihkan.',
      en: 'Explain why forest biodiversity matters and how a forest is restored.',
    },
    questions: [
      {
        prompt: {
          id: 'Apa arti keanekaragaman hayati?',
          en: 'What does biodiversity mean?',
        },
        options: [
          { id: 'Jumlah pohon yang paling tinggi.', en: 'The number of the tallest trees.' },
          { id: 'Luas sebuah hutan.', en: 'The size of a forest.' },
          {
            id: 'Beragamnya jenis makhluk hidup di suatu tempat.',
            en: 'The variety of living things in a place.',
          },
        ],
        answer: 2,
        explanation: {
          id: 'Hutan yang luas pun bisa miskin hayati kalau isinya hanya satu jenis tanaman.',
          en: 'Even a large forest can have little biodiversity if it holds only one kind of plant.',
        },
      },
      {
        prompt: {
          id: 'Mengapa menanam pohon asli daerah itu lebih baik daripada pohon dari tempat lain?',
          en: 'Why is planting native trees better than planting trees from elsewhere?',
        },
        options: [
          {
            id: 'Satwa setempat sudah bergantung pada pohon itu untuk makan dan berlindung.',
            en: 'Local animals already rely on them for food and shelter.',
          },
          { id: 'Pohon asli tidak perlu air.', en: 'Native trees need no water.' },
          { id: 'Pohon asli tumbuh penuh dalam seminggu.', en: 'Native trees are fully grown in a week.' },
        ],
        answer: 0,
        explanation: {
          id: 'Pohon asli cocok dengan tanah dan iklimnya, dan menjadi bagian dari rantai makanan satwa setempat.',
          en: 'Native trees suit the soil and climate, and are part of the local food chain.',
        },
      },
      {
        prompt: {
          id: 'Apa peran drone survei dalam memulihkan hutan?',
          en: 'What do survey drones do for forest restoration?',
        },
        options: [
          { id: 'Menumbuhkan pohon lebih cepat.', en: 'They make trees grow faster.' },
          {
            id: 'Memetakan area yang rusak agar tindakan tepat sasaran.',
            en: 'They map damaged areas so action goes where it is needed.',
          },
          { id: 'Menggantikan peran warga sekitar.', en: 'They replace the people who live nearby.' },
        ],
        answer: 1,
        explanation: {
          id: 'Drone hanya memberi informasi. Hutan pulih karena tindakan orang berdasarkan informasi itu.',
          en: 'Drones only give information. The forest recovers through what people do with it.',
        },
      },
    ],
    reflection: {
      id: 'Mengapa hutan di dataran tinggi penting bagi orang yang tinggal di hilir sungai?',
      en: 'Why does a highland forest matter to people living downstream?',
    },
  },
]

export function findLesson(regionId: string, level: number): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.regionId === regionId && lesson.level === level)
}

export function scoreQuiz(lesson: Lesson, answers: number[]): number {
  return lesson.questions.filter((question, index) => question.answer === answers[index]).length
}
