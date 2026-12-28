import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { fetchCandidateSession } from '../store/candidateAuthSlice'
import Skeleton from './Skeleton'

export function CandidateSessionRetry() {
  const dispatch = useDispatch()
  return (
    <main className="mx-auto max-w-md p-6 text-center" role="alert">
      <h1 className="text-lg font-bold">Could not load your application</h1>
      <p className="my-3">Please check your connection and try again.</p>
      <button type="button" className="rounded-lg bg-sky-700 px-5 py-3 text-white" onClick={() => dispatch(fetchCandidateSession())}>Try again</button>
    </main>
  )
}
export default function CandidateProtectedRoute({ children }) {
  const dispatch = useDispatch()
  const { code } = useParams()
  const { authenticated, checking, unavailable } = useSelector((s) => s.candidateAuth)

  useEffect(() => {
    if (checking) dispatch(fetchCandidateSession())
  }, [checking, dispatch])

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-100 p-6">
        <Skeleton rows={0} />
      </div>
    )
  }

  if (unavailable) return <CandidateSessionRetry />
  if (!authenticated) {
    return <Navigate to={code ? '/candidate-login/' + encodeURIComponent(code) : '/candidate-login'} replace />
  }

  return children
}

