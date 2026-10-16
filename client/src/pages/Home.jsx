import { Link } from 'react-router-dom'

import {
  ArrowRightIcon,
  AlertTriangleIcon,
  UserIcon,
  PillIcon,
  CalendarIcon,
  ChatIcon,
  ActivityIcon,
  LockIcon,
  LogoMark,
} from '../components/icons.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const FEATURES = [
  {
    Icon: UserIcon,
    title: 'Your profile',
    description: 'Keep your basic account and contact details in one place.',
  },
  {
    Icon: CalendarIcon,
    title: 'Appointments',
    description: 'View and manage your appointment schedule as the feature develops.',
  },
  {
    Icon: PillIcon,
    title: 'Medicine information',
    description: 'Explore medicine information with a focus on clear, understandable details.',
  },
  {
    Icon: ChatIcon,
    title: 'Health information assistant',
    description: 'Ask general health-information questions and find guidance for next steps.',
  },
]

export default function Home() {
  const { user, loading } = useAuth()
  const workspaceHref = user ? '/profile' : '/login'

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-3 rounded-xl" aria-label="MediGuide home">
            <LogoMark className="h-10 w-10" />
            <span className="text-xl font-extrabold tracking-tight text-slate-900">MediGuide</span>
          </Link>
          <div className="flex items-center gap-3">
            {!loading && user ? (
              <Link to="/profile" className="btn-primary">
                Open workspace <ArrowRightIcon className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-brand-700">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary">
                  Create account <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        <section className="relative isolate overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-24 -z-10 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 -z-10 h-96 w-96 rounded-full bg-sky-200/30 blur-3xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
            <div>
              <span className="badge bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Healthcare support, made clearer
              </span>
              <h1 className="mt-6 max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                A calmer way to navigate your <span className="text-brand-600">health journey.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
                MediGuide brings useful healthcare tools together in one place—from appointment
                organization and medicine information to a general health-information assistant.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {!loading && user ? (
                  <Link to="/profile" className="btn-primary px-6 py-3">
                    Go to your workspace <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="btn-primary px-6 py-3">
                      Get started <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                    <Link to="/login" className="btn-secondary px-6 py-3">
                      <LockIcon className="h-4 w-4" /> I already have an account
                    </Link>
                  </>
                )}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">
                Educational demo only. Use synthetic information—not real medical or sensitive personal data.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-lg">
              <div aria-hidden="true" className="absolute inset-5 rounded-[2rem] bg-emerald-100/70 blur-2xl" />
              <div className="relative rounded-[2rem] border border-emerald-100 bg-white p-5 shadow-2xl shadow-emerald-950/10 sm:p-7">
                <div className="flex items-center justify-between border-b border-slate-100 pb-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-brand-700">
                      <ActivityIcon className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Your care, connected</p>
                      <p className="mt-1 text-xs text-slate-500">A single place to get organized</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">MediGuide</span>
                </div>
                <div className="grid gap-3 py-5 sm:grid-cols-2">
                  {FEATURES.map(({ Icon, title, description }) => (
                    <div key={title} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h2 className="mt-4 text-sm font-bold text-slate-900">{title}</h2>
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">{description}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-amber-900">
                  <AlertTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
                  <p className="text-xs leading-relaxed">
                    MediGuide does not diagnose conditions, prescribe treatment, or replace a qualified healthcare professional.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:px-8 md:grid-cols-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Simple account access</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">Create an account or sign in to reach your private workspace.</p>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Designed for clarity</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">A straightforward interface for exploring the project’s healthcare tools.</p>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Privacy-aware demo</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">Authentication protects workspace routes; use fictional details while testing.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>© {new Date().getFullYear()} MediGuide — educational demo project.</p>
        <p>Not a medical device. Synthetic data only.</p>
      </footer>
    </div>
  )
}
