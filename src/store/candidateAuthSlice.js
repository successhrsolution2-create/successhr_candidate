import { createAsyncThunk, createSlice, nanoid } from '@reduxjs/toolkit'
import axios from 'axios'

const defaultHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
const API_ROOT = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : `http://${defaultHost}:5000`)
const CANDIDATE_SESSION_KEY = 'candidate_portal_user'

// Persist only session identifiers, never a second copy of the CMS record.
function persistToken(candidateToken, sessionId) {
  try {
    localStorage.removeItem('success-public-apply:candidate-session')
    if (candidateToken) localStorage.setItem(CANDIDATE_SESSION_KEY, JSON.stringify({ candidateToken, sessionId }))
    else localStorage.removeItem(CANDIDATE_SESSION_KEY)
  } catch {
    // The session can still be used in this tab if browser storage is disabled.
  }
}

function readToken() {
  try {
    const saved = JSON.parse(localStorage.getItem(CANDIDATE_SESSION_KEY))
    const candidateToken = saved?.candidateToken || null
    const sessionId = saved?.sessionId || nanoid()
    persistToken(candidateToken, sessionId)
    return { candidateToken, sessionId }
  } catch {
    return {}
  }
}

export const loginCandidatePortal = createAsyncThunk(
  'candidateAuth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${API_ROOT}/api/public/candidate/login`, credentials, { withCredentials: true })
      return data
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Login failed. Please check your Candidate ID and password.')
    }
  },
  { condition: (_, { getState }) => !getState().candidateAuth.loading }
)

export const fetchCandidateSession = createAsyncThunk(
  'candidateAuth/fetchMe',
  async (_, { getState, rejectWithValue }) => {
    const { candidateToken } = getState().candidateAuth
    try {
      const { data } = await axios.get(`${API_ROOT}/api/public/candidate/me`, {
        headers: { Authorization: `Bearer ${candidateToken}` }, timeout: 20000
      })
      return data.candidate
    } catch (error) {
      return rejectWithValue(error.response?.status === 401 ? 'expired' : 'unavailable')
    }
  },
  {
    condition: (_, { getState }) => {
      const session = getState().candidateAuth
      return Boolean(session.candidateToken && !session.authenticated && !session.requestId)
    }
  }
)

const { candidateToken, sessionId } = readToken()
const emptySession = {
  candidate: null, candidateToken: null, sessionId: null, checking: false, authenticated: false,
  loading: false, error: null, requestId: null, unavailable: false
}
const candidateAuthSlice = createSlice({
  name: 'candidateAuth',
  initialState: { ...emptySession, candidateToken, sessionId, checking: Boolean(candidateToken) },
  reducers: {
    logoutCandidate() {
      persistToken(null)
      return emptySession
    },
    setFromSignup(_, { payload }) {
      const sessionId = nanoid()
      persistToken(payload.candidateToken, sessionId)
      return { ...emptySession, sessionId, candidateToken: payload.candidateToken, checking: true }
    },
    candidateUpdated(state, { payload }) {
      if (payload?.id === state.candidate?.id) state.candidate = payload
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginCandidatePortal.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loginCandidatePortal.fulfilled, (_, { payload }) => {
        const sessionId = nanoid()
        persistToken(payload.candidateToken, sessionId)
        return { ...emptySession, sessionId, authenticated: true, candidate: payload.candidate, candidateToken: payload.candidateToken }
      })
      .addCase(loginCandidatePortal.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(fetchCandidateSession.pending, (state, action) => {
        state.checking = true
        state.unavailable = false
        state.requestId = action.meta.requestId
      })
      .addCase(fetchCandidateSession.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.requestId = null
        state.checking = false
        state.authenticated = true
        state.candidate = action.payload
      })
      .addCase(fetchCandidateSession.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        if (action.payload === 'expired') {
          persistToken(null)
          return { ...emptySession, error: 'Your session expired. Please log in again.' }
        }
        state.requestId = null
        state.checking = false
        state.unavailable = true
      })
  }
})

export const { logoutCandidate, setFromSignup, candidateUpdated } = candidateAuthSlice.actions
export default candidateAuthSlice.reducer
