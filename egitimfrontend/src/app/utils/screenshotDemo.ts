import type { ChatQAPair, ChatSession, Recommendation, UserPreferences } from './supabase'

export function isScreenshotDemo(): boolean {
  return process.env.NEXT_PUBLIC_SCREENSHOT_DEMO === '1'
}

function formMode(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('ornek') === 'form'
}

const DEMO_USER_ID = 'demo-user-screenshot'

export const demoAuthUser = {
  id: DEMO_USER_ID,
  email: 'ogrenci@ornek.local',
  email_confirmed_at: '2026-10-01T10:00:00.000Z',
  app_metadata: {},
  user_metadata: { full_name: 'Deneme Öğrenci' },
  aud: 'authenticated',
  created_at: '2026-10-01T10:00:00.000Z',
}

const demoProfile = {
  id: DEMO_USER_ID,
  full_name: 'Deneme Öğrenci',
  avatar_url: null,
  created_at: '2026-10-01T10:00:00.000Z',
  token_count: 18,
  last_transaction_id: null,
  last_purchase_at: null,
}

const demoPreferences: UserPreferences = {
  score_types: ['SAY'],
  score_type_rankings: { SAY: 20000 },
  score_type_departments: { SAY: ['Bilgisayar Mühendisliği', 'Yazılım Mühendisliği'] },
  score_type_careers: { SAY: 'Yazılım geliştirici olmak istiyorum' },
  university_type: 'Her İkisi',
  cities: ['İstanbul', 'Ankara', 'İzmir'],
  languages: ['Türkçe', 'İngilizce'],
  scholarship_types: ['ücretsiz', 'burslu'],
}

function row(
  id: number,
  university: string,
  faculty: string,
  department: string,
  ranking: number,
  min_score: string,
  city: string,
  language: string,
  scholarship_type: string,
  university_type: string,
  category: string,
): Recommendation {
  return {
    id,
    university,
    faculty,
    department,
    ranking,
    min_score,
    city,
    language,
    scholarship_type,
    university_type,
    score_type: 'SAY',
    category,
  }
}

const demoRecommendations: Recommendation[] = [
  row(1, 'Dokuz Eylül Üniversitesi', 'Mühendislik Fakültesi', 'Bilgisayar Mühendisliği', 23272, '473,48838', 'İzmir', 'İngilizce', 'Ücretsiz', 'Devlet', 'Gerçekçi Tercih'),
  row(2, 'Kadir Has Üniversitesi', 'Mühendislik ve Doğa Bilimleri Fakültesi', 'Bilgisayar Mühendisliği', 24264, '471,75488', 'İstanbul', 'İngilizce', 'Burslu', 'Vakıf', 'Gerçekçi Tercih'),
  row(3, 'İstanbul Bilgi Üniversitesi', 'Mühendislik ve Doğa Bilimleri Fakültesi', 'Bilgisayar Mühendisliği', 24963, '470,55988', 'İstanbul', 'İngilizce', 'Burslu', 'Vakıf', 'Gerçekçi Tercih'),
  row(4, 'Acıbadem Mehmet Ali Aydınlar Üniversitesi', 'Mühendislik ve Doğa Bilimleri Fakültesi', 'Bilgisayar Mühendisliği', 25722, '469,19659', 'İstanbul', 'İngilizce', 'Burslu', 'Vakıf', 'Güvenli Tercih'),
  row(5, 'İzmir Ekonomi Üniversitesi', 'Mühendislik Fakültesi', 'Yazılım Mühendisliği', 25986, '468,75939', 'İzmir', 'İngilizce', 'Burslu', 'Vakıf', 'Güvenli Tercih'),
  row(6, 'İstanbul Üniversitesi-Cerrahpaşa', 'Mühendislik Fakültesi', 'Bilgisayar Mühendisliği', 27165, '466,87481', 'İstanbul', 'Türkçe', 'Ücretsiz', 'Devlet', 'Güvenli Tercih'),
  row(7, 'Ankara Üniversitesi', 'Mühendislik Fakültesi', 'Bilgisayar Mühendisliği', 27586, '466,22625', 'Ankara', 'Türkçe', 'Ücretsiz', 'Devlet', 'Güvenli Tercih'),
  row(8, 'Marmara Üniversitesi', 'Teknoloji Fakültesi', 'Bilgisayar Mühendisliği', 27829, '465,83396', 'İstanbul', 'Türkçe', 'Ücretsiz', 'Devlet', 'Güvenli Tercih'),
  row(9, 'Gazi Üniversitesi', 'Teknoloji Fakültesi', 'Bilgisayar Mühendisliği', 34627, '455,5998', 'Ankara', 'Türkçe', 'Ücretsiz', 'Devlet', 'Güvenli Tercih'),
]

type Store = {
  profile: typeof demoProfile
  sessions: ChatSession[]
  pairs: ChatQAPair[]
  preferences: UserPreferences | null
  recommendations: Recommendation[] | null
}

function freshStore(): Store {
  const empty = formMode()
  const now = '2026-12-21T16:00:00.000Z'
  return {
    profile: { ...demoProfile },
    sessions: empty
      ? [{
          id: 'session-form',
          user_id: DEMO_USER_ID,
          title: 'Yeni Sohbet',
          created_at: now,
          updated_at: now,
        }]
      : [
          {
            id: 'session-list',
            user_id: DEMO_USER_ID,
            title: 'Tercih Listesi',
            created_at: now,
            updated_at: now,
          },
          {
            id: 'session-question',
            user_id: DEMO_USER_ID,
            title: 'YTÜ bilgisayar sıralaması',
            created_at: '2026-12-20T12:00:00.000Z',
            updated_at: '2026-12-20T12:05:00.000Z',
          },
        ],
    pairs: empty
      ? []
      : [
          {
            id: 'pair-1',
            session_id: 'session-list',
            question: 'Tercih listemi oluştur.',
            answer: 'SAY puan türü için 9 programlık bir liste hazırlandı. 3 satır gerçekçi bantta, 6 satır güvenli bantta. Sıralaman 20.000. Liste sol panelde duruyor.',
            question_timestamp: now,
            answer_timestamp: now,
            pair_index: 0,
          },
          {
            id: 'pair-2',
            session_id: 'session-list',
            question: 'Bu listedeki güvenli tercihlerim hangileri?',
            answer: 'Güvenli tercihler: Acıbadem Mehmet Ali Aydınlar Üniversitesi Bilgisayar Mühendisliği (25.722), İzmir Ekonomi Üniversitesi Yazılım Mühendisliği (25.986), İstanbul Üniversitesi-Cerrahpaşa Bilgisayar Mühendisliği (27.165), Ankara Üniversitesi Bilgisayar Mühendisliği (27.586), Marmara Üniversitesi Bilgisayar Mühendisliği (27.829) ve Gazi Üniversitesi Bilgisayar Mühendisliği (34.627).',
            question_timestamp: now,
            answer_timestamp: now,
            pair_index: 1,
          },
          {
            id: 'pair-3',
            session_id: 'session-question',
            question: 'YTÜ bilgisayar mühendisliği sıralaması kaç?',
            answer: 'Bu örnek ekranda cevap, yerel yerleştirme tablosundan okunmuş gibi gösterilir. Canlı cevap servisi bu makinede kapalıdır.',
            question_timestamp: '2026-12-20T12:00:00.000Z',
            answer_timestamp: '2026-12-20T12:05:00.000Z',
            pair_index: 0,
          },
        ],
    preferences: empty ? null : { ...demoPreferences },
    recommendations: empty ? null : demoRecommendations.map((item) => ({ ...item })),
  }
}

let store: Store | null = null

function getStore(): Store {
  if (!store) store = freshStore()
  return store
}

function matches(row: Record<string, unknown>, filters: Array<[string, unknown]>): boolean {
  return filters.every(([key, value]) => row[key] === value)
}

export function createDemoClient() {
  const auth = {
    getSession: async () => ({
      data: { session: { user: demoAuthUser } },
      error: null,
    }),
    getUser: async () => ({ data: { user: demoAuthUser }, error: null }),
    signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ data: { user: demoAuthUser, session: { user: demoAuthUser } }, error: null }),
    signUp: async () => ({ data: { user: demoAuthUser, session: { user: demoAuthUser } }, error: null }),
    refreshSession: async () => ({ data: { session: { user: demoAuthUser } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  }

  function from(table: string) {
    const state: {
      action: 'select' | 'insert' | 'update' | 'delete'
      payload: Record<string, unknown> | Record<string, unknown>[] | null
      filters: Array<[string, unknown]>
      notNull: string[]
      single: boolean
    } = { action: 'select', payload: null, filters: [], notNull: [], single: false }

    const execute = () => {
      const data = getStore()
      if (table === 'profiles') {
        if (state.action === 'update' && state.payload && !Array.isArray(state.payload)) {
          data.profile = { ...data.profile, ...state.payload }
          return { data: state.single ? data.profile : [data.profile], error: null }
        }
        if (state.action === 'insert') {
          return { data: state.single ? data.profile : [data.profile], error: null }
        }
        return { data: state.single ? data.profile : [data.profile], error: null }
      }

      if (table === 'chat_sessions') {
        if (state.action === 'insert' && Array.isArray(state.payload)) {
          const created: ChatSession = {
            id: `session-${Date.now()}`,
            user_id: DEMO_USER_ID,
            title: String(state.payload[0]?.title || 'Yeni Sohbet'),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
          data.sessions.unshift(created)
          return { data: state.single ? created : [created], error: null }
        }
        if (state.action === 'delete') {
          const id = state.filters.find(([key]) => key === 'id')?.[1]
          data.sessions = data.sessions.filter((session) => session.id !== id)
          data.pairs = data.pairs.filter((pair) => pair.session_id !== id)
          return { data: null, error: null }
        }
        if (state.action === 'update' && state.payload && !Array.isArray(state.payload)) {
          const id = state.filters.find(([key]) => key === 'id')?.[1]
          data.sessions = data.sessions.map((session) =>
            session.id === id ? { ...session, ...state.payload, updated_at: new Date().toISOString() } as ChatSession : session,
          )
          const updated = data.sessions.find((session) => session.id === id) || null
          return { data: state.single ? updated : data.sessions, error: null }
        }
        const id = state.filters.find(([key]) => key === 'id')?.[1]
        const rows = id ? data.sessions.filter((session) => session.id === id) : data.sessions
        return { data: state.single ? rows[0] || null : rows, error: null }
      }

      if (table === 'chat_qa_pairs') {
        if (state.action === 'insert' && Array.isArray(state.payload)) {
          const created: ChatQAPair = {
            id: `pair-${Date.now()}`,
            session_id: String(state.payload[0]?.session_id || ''),
            question: String(state.payload[0]?.question || ''),
            answer: null,
            question_timestamp: new Date().toISOString(),
            answer_timestamp: null,
            pair_index: Number(state.payload[0]?.pair_index || 0),
          }
          data.pairs.push(created)
          return { data: state.single ? created : [created], error: null }
        }
        if (state.action === 'update' && state.payload && !Array.isArray(state.payload)) {
          const id = state.filters.find(([key]) => key === 'id')?.[1]
          data.pairs = data.pairs.map((pair) =>
            pair.id === id
              ? { ...pair, answer: String(state.payload && !Array.isArray(state.payload) ? state.payload.answer : ''), answer_timestamp: new Date().toISOString() }
              : pair,
          )
          const updated = data.pairs.find((pair) => pair.id === id) || null
          return { data: state.single ? updated : data.pairs, error: null }
        }
        const sessionId = state.filters.find(([key]) => key === 'session_id')?.[1]
        const rows = data.pairs
          .filter((pair) => (sessionId ? pair.session_id === sessionId : true))
          .sort((a, b) => a.pair_index - b.pair_index)
        return { data: state.single ? rows[0] || null : rows, error: null }
      }

      if (table === 'user_sessions') {
        const row = {
          user_id: DEMO_USER_ID,
          preferences: data.preferences,
          recommendations: data.recommendations,
        }
        if (state.filters.length && !matches(row, state.filters)) {
          return { data: state.single ? null : [], error: null }
        }
        if (state.notNull.some((key) => row[key as 'preferences' | 'recommendations'] == null)) {
          return { data: state.single ? null : [], error: null }
        }
        return { data: state.single ? row : [row], error: null }
      }

      return { data: state.single ? null : [], error: null }
    }

    const builder: Record<string, unknown> = {
      select() { return builder },
      insert(payload: Record<string, unknown> | Record<string, unknown>[]) {
        state.action = 'insert'
        state.payload = payload
        return builder
      },
      update(payload: Record<string, unknown>) {
        state.action = 'update'
        state.payload = payload
        return builder
      },
      delete() {
        state.action = 'delete'
        return builder
      },
      eq(key: string, value: unknown) {
        state.filters.push([key, value])
        return builder
      },
      not(key: string) {
        state.notNull.push(key)
        return builder
      },
      order() { return builder },
      limit() { return builder },
      single() {
        state.single = true
        return builder
      },
      then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) {
        return Promise.resolve(execute()).then(resolve, reject)
      },
    }
    return builder
  }

  async function rpc(name: string, args: Record<string, unknown>) {
    const data = getStore()
    if (name === 'get_user_session') {
      return {
        data: [{ preferences: data.preferences, recommendations: data.recommendations }],
        error: null,
      }
    }
    if (name === 'upsert_user_preferences') {
      data.preferences = (args.preferences_data as UserPreferences | null) || null
      return { data: null, error: null }
    }
    if (name === 'update_user_recommendations') {
      data.recommendations = (args.recommendations_data as Recommendation[] | null) || null
      return { data: null, error: null }
    }
    return { data: null, error: null }
  }

  return { auth, from, rpc }
}

export function demoApiAnswer(mode: string, userInput: string): string {
  if (mode === 'create_list') {
    const grouped = {
      SAY: (getStore().recommendations || demoRecommendations).map((item) => ({
        university: item.university,
        department: item.department,
        faculty: item.faculty,
        city: item.city,
        ranking: item.ranking,
        score_type: item.score_type,
        min_score: item.min_score,
        language: item.language,
        scholarship_type: item.scholarship_type,
        university_type: item.university_type,
        category: item.category,
      })),
    }
    getStore().recommendations = demoRecommendations.map((item) => ({ ...item }))
    getStore().preferences = { ...demoPreferences }
    return JSON.stringify(grouped)
  }

  if (mode === 'add_department') {
    return JSON.stringify([
      {
        'Üniversite Adı': 'Yıldız Teknik Üniversitesi',
        'Fakülte Adı': 'Elektrik-Elektronik Fakültesi',
        'Bölüm Adı': 'Bilgisayar Mühendisliği',
        'İl': 'İstanbul',
        'Sıralama': '18.420',
        'Taban Puanı': '482,10',
        'Öğretim Dili': 'İngilizce',
        'Burs Türü': 'Ücretsiz',
        'Puan Türü': 'SAY',
        'Üniversite Türü': 'Devlet',
      },
    ])
  }

  if (mode === 'chat_about_list') {
    return 'Listendeki güvenli tercihler, sıralaman 20.000 iken kabul ihtimali daha yüksek olan satırlardır. Örnek olarak Marmara Üniversitesi Bilgisayar Mühendisliği 27.829 ve Gazi Üniversitesi Bilgisayar Mühendisliği 34.627 bu banttadır.'
  }

  if (/ytü|yıldız/i.test(userInput) && /bilgisayar/i.test(userInput)) {
    return 'Örnek cevap: Yıldız Teknik Üniversitesi Bilgisayar Mühendisliği için bu ekranda gösterilen sıralama yerel tablodan alınmış bir örnektir. Canlı cevap servisi kapalı olduğu için bu cümle rapor ekranı içindir.'
  }

  return 'Örnek cevap: Bu soru yerel örnek veriyle yanıtlandı. Taban puan ve sıralama, canlı servis kapalıyken rapor için hazırlanmış örnek satırlardan gelir.'
}
