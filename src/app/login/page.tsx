import Link from "@/components/app-link";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") ? params.next : "/observability";

  return (
    <main className="auth-page flex min-h-screen items-center justify-center bg-[#f7f8fa] px-6 py-12 text-[#0c1117]">
      <section className="panel w-full space-y-5">
        <div>
          <p className="page-kicker">TASUKI KEIFU</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">管理员登录 / Admin sign in</h1>
          <p className="mt-2 text-sm text-slate-500">登录后进入管理入口。</p>
        </div>
        {params.error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            账号或密码不正确。
          </p>
        )}
        <form className="space-y-4" method="post" action="/api/auth/login">
          <input type="hidden" name="next" value={next} />
          <label className="filter-field">
            <span className="filter-label">账号</span>
            <input className="filter-input" name="username" autoComplete="username" required />
          </label>
          <label className="filter-field">
            <span className="filter-label">密码</span>
            <input className="filter-input" type="password" name="password" autoComplete="current-password" required />
          </label>
          <button
            className="w-full rounded-xl bg-[#0c1117] px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
            type="submit"
          >
            登录 / Sign in
          </button>
        </form>
        <Link className="inline-block text-sm font-medium text-slate-600 underline-offset-4 hover:text-[#0c1117] hover:underline" href="/zh">
          返回数据站
        </Link>
      </section>
    </main>
  );
}
